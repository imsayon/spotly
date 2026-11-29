const assert = require('node:assert/strict');
const { test } = require('node:test');
require('reflect-metadata');
const { QueueService } = require('../dist/modules/queue/queue.service');
const { CreateOutletDtoSchema } = require('@spotly/types');

test('verification recovery checks ownership and exposes only redemption status', async () => {
  let queried = false;
  const db = { assertOutletOwner: async () => { throw Error('wrong owner'); }, queueEntry: { findFirst: async args => {
    queried = true;
    assert.deepEqual(args.where, { outletId: 'outlet', status: 'CALLED', verificationUsedAt: { not: null } });
    assert.deepEqual(args.select, { id: true, outletId: true, verificationUsedAt: true });
    return { id: 'entry', outletId: 'outlet', verificationUsedAt: 'now' };
  } } };
  const service = new QueueService(db, {});
  await assert.rejects(service.getOutletVerification('outlet', 'other'), /wrong owner/);
  assert.equal(queried, false);
  db.assertOutletOwner = async (outlet, user) => { assert.equal(outlet, 'outlet'); assert.equal(user, 'owner'); };
  assert.deepEqual(await service.getOutletVerification('outlet', 'owner'), { entryId: 'entry', outletId: 'outlet', verifiedAt: 'now' });
});
test('outlet hours and time zone remain valid before daily queue numbering', () => {
  const valid = { merchantId: '00000000-0000-4000-8000-000000000001', name: 'Test outlet', openTime: '09:00', closeTime: '21:00', timezone: 'Asia/Kolkata' };
  assert.equal(CreateOutletDtoSchema.safeParse(valid).success, true);
  for (const change of [{ openTime: '24:00' }, { closeTime: '18:90' }, { timezone: 'Not/AZone' }]) {
    assert.equal(CreateOutletDtoSchema.safeParse({ ...valid, ...change }).success, false);
  }
});
