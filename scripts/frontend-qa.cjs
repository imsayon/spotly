// Production-route rendering with browser-boundary fixtures. No live auth or writes.
// Start static exports on ports 4100/4102; run with Playwright available on NODE_PATH.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const now = new Date().toISOString();
const user = { id: '00000000-0000-4000-8000-000000000001', email: 'review@example.test', aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: { full_name: 'Sam' }, created_at: now };
const outlets = [{ id: 'o1', merchantId: 'm1', name: 'Main outlet', address: '12 Main Street', isActive: true, openTime: '09:00', closeTime: '21:00', timezone: 'Asia/Kolkata', lat: 22.5726, lng: 88.3639 }, { id: 'o2', merchantId: 'm1', name: 'North outlet', address: '8 North Road', isActive: false, openTime: '10:00', closeTime: '20:00', timezone: 'Asia/Kolkata' }];
const merchant = { id: 'm1', ownerId: user.id, name: 'Corner House', category: 'Coffee', description: 'Your neighborhood coffee shop. Drop in for a good cup and a little time to yourself.', address: '12 Main Street', phone: '+919999999999', lat: 12.97, lng: 77.59, outlets };
const entries = [['e1', 41, 'CALLED'], ['e2', 42, 'WAITING'], ['e3', 43, 'WAITING'], ['e4', 44, 'PENDING_ACCEPTANCE']].map(([id, tokenNumber, status]) => ({ id, tokenNumber, status, outletId: 'o1', userId: user.id, createdAt: now, outlet: outlets[0] }));
const fixtures = {
  '/user/me': { ...user, name: 'Sam', location: 'Bengaluru', phone: '+919999999999', role: 'CONSUMER' },
  '/merchant/me': merchant, '/merchant/m1': merchant,
  '/merchant': [merchant, { ...merchant, id: 'm2', name: 'Northside Studio', category: 'Services', outlets: [] }, { ...merchant, id: 'm3', name: 'Riverside Care', category: 'Health', outlets: [] }],
  '/outlet/merchant/m1': outlets, '/outlet/o1': outlets[0],
  '/queue/active': entries[1], '/queue/entry/e2': entries[1], '/queue/outlet/o1': entries,
  '/queue/outlet/o1/verification': null, '/queue/outlet/o1/history': entries, '/queue/history': entries, '/queue/outlet/o2': [],
  '/favorite': [{ id: 'f1', outletId: 'o1', outlet: { ...outlets[0], merchant } }],
  '/menu/outlet/o1': [{ id: 'c1', name: 'Coffee', outletId: 'o1', items: [{ id: 'i1', categoryId: 'c1', name: 'Flat white', description: 'Double espresso, silky milk.', price: 180, isAvailable: true }] }],
  '/review/outlet/o1/stats': { avgRating: 4.5, count: 2 },
  '/review/outlet/o1': [5, 4].map((rating, i) => ({ id: `r${i}`, userId: i ? 'other' : user.id, outletId: 'o1', rating, comment: 'A lovely corner of the neighborhood.', createdAt: now, user: { name: i ? 'Alex' : 'Sam' } })),
};
const suites = [
  ['consumer', 4100, ['/home', '/home?q=corner&scope=global', '/merchant?id=m1&outletId=o1', '/home/queue?entryId=e2', '/home/favorites', '/home/profile']],
  ['merchant', 4102, ['/dashboard', '/dashboard/outlets', '/dashboard/outlets/detail?id=o1', '/dashboard/inventory', '/dashboard/analytics', '/dashboard/settings', '/dashboard/business', '/dashboard/settings/reviews']],
];
(async () => {
  const browser = await chromium.launch({ headless: true });
  const results = [];
  fs.mkdirSync('/tmp/spotly-ui-qa', { recursive: true });
  try {
    for (const [role, port, routes] of suites) {
      const env = fs.readFileSync(`${role}-client/.env.local`, 'utf8');
      const authUrl = env.match(/^NEXT_PUBLIC_SUPABASE_URL\s*=\s*["']?([^\s"']+)/m)?.[1];
      assert(authUrl, 'Local public Supabase URL is required');
      const storageKey = `sb-${new URL(authUrl).hostname.split('.')[0]}-auth-token`;
      const context = await browser.newContext();
      await context.addInitScript(({ user, storageKey }) => {
        const b64 = value => btoa(JSON.stringify(value)).replace(/=/g, '');
        localStorage.setItem(storageKey, JSON.stringify({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })}.fixture`, refresh_token: 'fixture', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user }));
      }, { user, storageKey });
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.hostname === 'localhost' && ['4100', '4102'].includes(url.port)) {
          // Python static server doesn't resolve Next's extensionless exports.
          if (route.request().isNavigationRequest() && url.pathname !== '/' && !url.pathname.includes('.')) {
            const response = await route.fetch({ url: `${url.origin}${url.pathname}.html${url.search}` });
            return route.fulfill({ response });
          }
          return route.continue();
        }
        if (url.pathname.includes('/auth/v1/')) return route.fulfill({ json: { user } });
        const path = url.pathname.split('/api/v1')[1];
        if (path === '/outlet/discover') {
          const items = [
            { ...outlets[0], merchant: { name: 'Corner House', category: 'Coffee' }, distanceMeters: null },
            { ...outlets[1], merchant: { name: 'Northside Studio', category: 'Services' }, distanceMeters: null },
          ].filter(item => !url.searchParams.get('category') || item.merchant.category === url.searchParams.get('category'));
          return route.fulfill({ json: { data: { items } } });
        }
        if (route.request().method() === 'GET' && Object.hasOwn(fixtures, path)) return route.fulfill({ json: { data: fixtures[path] } });
        return route.fulfill({ status: 503, json: { message: 'Offline fixture: no external request was made' } });
      });
      const page = await context.newPage();
      let errors = [];
      page.on('pageerror', error => errors.push(error.message));
      for (const width of [390, 768, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        for (const path of routes) {
          errors = [];
          await page.goto(`http://localhost:${port}${path}`);
          await page.waitForTimeout(500);
          await page.locator('h1').first().waitFor();
          await page.evaluate(() => document.fonts.ready);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
          const headings = await page.locator('h1').allTextContents();
          const result = { role, path, width, overflow, errors: [...errors], headings };
          results.push(result);
          if (overflow) { console.log(await page.evaluate(() => [...document.querySelectorAll("body *")].filter(el => el.getBoundingClientRect().right > innerWidth + 1).map(el => ({ tag: el.tagName, class: el.className, width: el.getBoundingClientRect().width, right: el.getBoundingClientRect().right })).slice(-15))); await page.screenshot({path: "/tmp/spotly-ui-qa/overflow.png", fullPage: true}); }
          assert.equal(overflow, false, JSON.stringify(result));
          assert.deepEqual(errors, [], JSON.stringify(result));
          await page.screenshot({ path: `/tmp/spotly-ui-qa/final-${role}-${path.replace(/\W+/g, '-')}-${width}.png`, fullPage: true });
          if (role === 'consumer' && path.includes('scope=global')) {
            const map = page.locator('.of-map-pane .leaflet-container');
            await map.waitFor();
            assert((await map.boundingBox()).height >= 360, 'Map must retain a usable height');
            const marker = page.locator('.of-map-pane .spotly-map-div-icon').first();
            await marker.waitFor();
            const bounds = await marker.boundingBox(), area = await map.boundingBox();
            assert(bounds.x >= area.x && bounds.x <= area.x + area.width && bounds.y >= area.y && bounds.y <= area.y + area.height, 'Global results must center the outlet, not the default city');
            assert.equal(await page.locator('.of-pass-track .reached').count(), 2);

            await page.getByRole('button', { name: 'Coffee', exact: true }).click();
            await page.waitForFunction(() => document.querySelectorAll('.of-place').length === 1);
            assert.equal(await page.getByRole('button', { name: 'Services', exact: true }).isVisible(), true);
          }
          if (role === 'merchant' && width === 390 && path === '/dashboard') {
            const menu = page.getByRole('button', { name: /menu/i });
            if (await menu.count()) { await menu.first().click(); await page.getByRole('link', { name: /outlets/i }).first().waitFor(); }
          }
        }
      }
      if (role === 'consumer') {
        let fail = true;
        await context.route('**/api/v1/outlet/discover*', route => fail ? route.fulfill({ status: 503, json: { message: 'Deliberate fixture outage' } }) : route.fulfill({ json: { data: { items: [] } } }));
        await page.goto(`http://localhost:${port}/home?q=corner&scope=global`);
        await page.getByText('Deliberate fixture outage', { exact: false }).waitFor();
        fail = false;
        await page.getByRole('button', { name: /retry|try again/i }).click();
        await page.getByText(/no .*places|no .*outlets|no .*results/i).first().waitFor();
      }
      if (role === 'merchant') {
        let category = null, rejectCreate = true;
        await context.route('**/api/v1/menu/outlet/o1', route => route.fulfill({ json: { data: category ? [category] : [] } }));
        await context.route('**/api/v1/menu/category', route => {
          assert.deepEqual(route.request().postDataJSON(), { outletId: 'o1', name: 'Acceptance services' });
          if (rejectCreate) return route.fulfill({ status: 503, json: { message: 'Deliberate category write failure' } });
          category = { id: 'acceptance-category', outletId: 'o1', name: 'Acceptance services', items: [] };
          return route.fulfill({ json: { data: category } });
        });
        await page.goto(`http://localhost:${port}/dashboard/inventory`);
        await page.getByRole('button', { name: 'Add category', exact: true }).click();
        assert.equal(await page.getByRole('button', { name: 'Save category', exact: true }).isDisabled(), true);
        await page.getByLabel('Category name', { exact: true }).fill('Acceptance services');
        await page.getByRole('button', { name: 'Save category', exact: true }).click();
        await page.getByRole('alert').filter({ hasText: 'Category creation could not be confirmed' }).waitFor();
        assert.equal(await page.getByLabel('Category name', { exact: true }).inputValue(), 'Acceptance services');
        rejectCreate = false;
        await page.getByRole('button', { name: 'Save category', exact: true }).click();
        await page.getByRole('heading', { name: 'Acceptance services', exact: true }).waitFor();
        assert.equal(await page.getByLabel('Category name', { exact: true }).count(), 0);
      }
      await context.close();
    }
    const anonymous = await browser.newContext();
    await anonymous.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'localhost') return route.abort();
      if (route.request().isNavigationRequest() && url.pathname !== '/' && !url.pathname.includes('.')) {
        const response = await route.fetch({ url: `${url.origin}${url.pathname}.html${url.search}` });
        return route.fulfill({ response });
      }
      return route.continue();
    });
    const signIn = await anonymous.newPage();
    await signIn.goto('http://localhost:4102/dashboard/outlets/detail?id=o1');
    await signIn.waitForURL('**/auth/sign-in?returnTo=*');
    assert.equal(new URL(signIn.url()).searchParams.get('returnTo'), '/dashboard/outlets/detail?id=o1');
    for (const [role, port] of [['consumer', 4100], ['merchant', 4102]]) {
      for (const width of [390, 768, 1440]) {
        await signIn.setViewportSize({ width, height: 1000 });
        for (const path of ['/', '/auth/sign-in', '/auth/sign-up', '/auth/reset', '/auth/verify', '/auth/update-password']) {
          await signIn.goto(`http://localhost:${port}${path}`);
          await signIn.locator('h1').first().waitFor();
          await signIn.evaluate(() => document.fonts.ready);
          const overflow = await signIn.evaluate(() => document.documentElement.scrollWidth > innerWidth);
          results.push({ role, path, width, overflow, mode: 'anonymous' });
          assert.equal(overflow, false, `${role} ${path} at ${width}px`);
          await signIn.screenshot({ path: `/tmp/spotly-ui-qa/public-${role}-${path.replace(/\W+/g, '-')}-${width}.png`, fullPage: true });
        }
      }
      await signIn.emulateMedia({ reducedMotion: 'reduce' });
      await signIn.goto(`http://localhost:${port}/`);
      const reveal = role === 'consumer' ? '[data-gf-reveal]' : '[data-mf-reveal]';
      assert.equal(await signIn.locator(reveal).first().evaluate(el => getComputedStyle(el).opacity), '1');
      if (role === 'consumer') {
        await signIn.getByRole('button', { name: 'Send sample request', exact: false }).click();
        await signIn.getByRole('tab', { name: 'Verify', exact: true }).click();
        await signIn.getByText('Illustration only. This is not a valid QR code.', { exact: true }).waitFor();
      }
    }
    await anonymous.close();
  } finally {
    fs.writeFileSync('/tmp/spotly-ui-qa/final-render-results.json', JSON.stringify(results, null, 2));
    await browser.close();
  }
  console.log(`PASS: ${results.length} production-route renders; navigation, visible outlet maps, discovery filters, category write recovery and signed-out redirect passed. Fixtures only.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
