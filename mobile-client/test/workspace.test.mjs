import assert from 'node:assert/strict';
import test from 'node:test';
import { readWorkspace, createOrResumeBusiness } from '../src/features/business/workspace.ts';
const response = data => ({ data: { data } });
const notFound = () => Promise.reject({ response: { status: 404 } });
test('only a missing merchant opens setup; outlet and queue 404s remain errors', async () => {
  assert.equal((await readWorkspace(notFound, '', () => true)).merchant, null);
  for (const failingPath of ['/outlet/merchant/m1', '/queue/outlet/o1']) {
    await assert.rejects(readWorkspace(async path => {
      if (path === failingPath) return notFound();
      return response(path === '/merchant/me' ? { id: 'm1' } : [{ id: 'o1' }]);
    }, '', () => true), error => error.response.status === 404);
  }
});
test('late outlet load cannot replace a newer selected outlet', async () => {
  let release, generation = 1;
  const pending = new Promise(resolve => { release = resolve; });
  const get = async path => {
    if (path === '/merchant/me') return response({ id: 'm1' });
    if (path.startsWith('/outlet/')) return response([{ id: 'o1' }, { id: 'o2' }]);
    if (path === '/queue/outlet/o1') { await pending; return response([{ id: 'old', outletId: 'o1' }]); }
    return response(path.endsWith('/verification') ? null : [{ id: 'new', outletId: 'o2' }]);
  };
  const old = readWorkspace(get, 'o1', () => generation === 1);
  await new Promise(resolve => setImmediate(resolve));
  generation = 2;
  const fresh = await readWorkspace(get, 'o2', () => generation === 2);
  release();
  assert.equal(await old, undefined);
  assert.equal(fresh.outletId, 'o2');
  assert.equal(fresh.queue[0].id, 'new');
});

test('setup resumes a committed business after a lost create response', async () => {
  let reads = 0, writes = 0;
  const business = await createOrResumeBusiness(async () => ++reads === 1 ? notFound() : response({ id: 'committed' }), async () => { writes++; throw Error('response lost'); });
  assert.equal(business.id, 'committed');
  assert.equal(writes, 1);
  await assert.rejects(createOrResumeBusiness(async () => { throw Error('offline'); }, async () => { throw Error('must not create'); }), /offline/);
});
