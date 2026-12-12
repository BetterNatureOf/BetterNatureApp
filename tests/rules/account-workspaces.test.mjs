import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { before, beforeEach, after, it } from 'node:test';
const require = createRequire(new URL('../../functions/package.json', import.meta.url));
const admin = require('firebase-admin');
const {
  enrollAccountWorkspace
} = require('./accountWorkspaces.js');
const {
  pickupEligible
} = require('./lib/pickupEligibility.js');
const {
  canVolunteer,
  canPartner,
  workspaceFor
} = require('./lib/accountWorkspaces.js');
const PROJECT = 'demo-bn-workspace-tests';
let db;
before(() => {
  if (!admin.apps.length) admin.initializeApp({
    projectId: PROJECT
  });
  db = admin.firestore();
});
after(async () => Promise.all(admin.apps.map(a => a.delete())));
beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
    method: 'DELETE'
  });
  await db.doc('chapters/ch').set({
    name: 'Memphis'
  });
});
const approved = {
  role: 'member',
  name: 'Volunteer',
  email: 'fixture@example.test',
  chapter_id: 'ch',
  chapter_name: 'Memphis',
  member_status: 'approved',
  verification_status: 'approved',
  contract_volunteer_signed: true,
  driver_setup_complete: true
};
const organization = {
  name: 'Community kitchen',
  address: '123 Fixture Street, Memphis',
  phone: '9015550100',
  chapter_id: 'ch',
  partner_type: 'restaurant'
};
const partner = (uid, extra = {}) => enrollAccountWorkspace(db, {
  mode: 'partner',
  organization,
  ...extra
}, uid);
const user = async uid => (await db.doc(`users/${uid}`).get()).data();
it('uses one UID, preserves volunteer approval and creates only a pending owned partner', async () => {
  await db.doc('users/u').set(approved);
  const r = await partner('u', {
    role: 'executive',
    restaurant_status: 'approved',
    user_id: 'victim'
  });
  const u = await user('u'),
    org = (await db.doc(`restaurants/${r.restaurantId}`).get()).data();
  assert.equal(u.role, 'member');
  assert.deepEqual(u.roles, ['partner']);
  assert.equal(u.member_status, 'approved');
  assert.equal(org.status, 'pending');
  assert.equal(org.user_id, 'u');
  assert.equal(u.restaurant_status, 'pending');
  assert.equal(pickupEligible(u), true);
  assert.equal(canVolunteer(u), true);
  assert.equal(canPartner(u), true);
  assert.equal(workspaceFor(u, 'partner'), 'partner');
  assert.equal(workspaceFor(u, 'volunteer'), 'volunteer');
});
it('simultaneous retries create one organization without duplicate roles', async () => {
  await db.doc('users/u').set(approved);
  await Promise.all([partner('u'), partner('u')]);
  assert.equal((await db.collection('restaurants').get()).size, 1);
  assert.deepEqual((await user('u')).roles, ['partner']);
});
it('partner approval cannot approve a pending volunteer or bypass ID/contract/driver requirements', async () => {
  const u = {
    ...approved,
    roles: ['partner'],
    member_status: 'pending',
    restaurant_status: 'approved'
  };
  assert.equal(pickupEligible(u), false);
  for (const field of ['verification_status', 'contract_volunteer_signed', 'driver_setup_complete']) assert.equal(pickupEligible({
    ...u,
    member_status: 'approved',
    [field]: null
  }), false);
  assert.equal(pickupEligible({
    ...u,
    member_status: 'approved'
  }), true);
});
it('a partner adds volunteer access pending review while preserving partner approval and primary role', async () => {
  await db.doc('users/u').set({
    role: 'restaurant',
    restaurant_id: 'r',
    restaurant_status: 'approved',
    chapter_id: 'ch',
    member_status: 'approved'
  });
  const input = {
    mode: 'volunteer',
    name: 'Partner owner',
    phone: '9015550100',
    dob: '2000-01-01'
  };
  await enrollAccountWorkspace(db, input, 'u');
  const u = await user('u');
  assert.equal(u.role, 'restaurant');
  assert.deepEqual(u.roles, ['member']);
  assert.equal(u.member_status, 'pending');
  assert.equal(u.restaurant_status, 'approved');
  assert.equal(pickupEligible(u), false);
  await db.doc('users/u').update({
    member_status: 'approved'
  });
  await enrollAccountWorkspace(db, input, 'u');
  assert.equal((await user('u')).member_status, 'approved', 'retry must not reset approval');
});
it('preserves leadership scope and extra roles', async () => {
  await db.doc('users/u').set({
    ...approved,
    role: 'chapter_president',
    roles: ['member']
  });
  await partner('u');
  const u = await user('u');
  assert.equal(u.role, 'chapter_president');
  assert.equal(u.chapter_id, 'ch');
  assert.deepEqual(u.roles, ['member', 'partner']);
  await assert.rejects(partner('u', {
    organization: {
      ...organization,
      chapter_id: 'other'
    }
  }), e => e.code === 'invalid-argument');
});
it('rejects signed-out, disabled, invalid details and foreign ownership atomically', async () => {
  await assert.rejects(partner(null), e => e.code === 'unauthenticated');
  await db.doc('users/u').set({
    ...approved,
    disabled: true
  });
  await assert.rejects(partner('u'), e => e.code === 'permission-denied');
  await db.doc('users/u').set(approved);
  await assert.rejects(partner('u', {
    organization: {
      ...organization,
      address: ''
    }
  }), e => e.code === 'invalid-argument');
  assert.equal((await db.collection('restaurants').get()).size, 0);
  await db.doc('restaurants/foreign').set({
    user_id: 'other',
    status: 'approved'
  });
  await db.doc('users/u').update({
    restaurant_id: 'foreign'
  });
  await assert.rejects(partner('u'), e => e.code === 'permission-denied');
  assert.equal((await user('u')).roles, undefined);
});
it('rejects invalid birth dates and keeps guardian consent pending for minors', async () => {
  await db.doc('users/u').set({
    role: 'restaurant',
    chapter_id: 'ch',
    restaurant_status: 'approved'
  });
  await assert.rejects(enrollAccountWorkspace(db, {
    mode: 'volunteer',
    name: 'Person',
    phone: '9015550100',
    dob: '2020-02-31'
  }, 'u'), e => e.code === 'invalid-argument');
  await enrollAccountWorkspace(db, {
    mode: 'volunteer',
    name: 'Person',
    phone: '9015550100',
    dob: '2010-01-01'
  }, 'u', {
    now: new Date('2026-12-12')
  });
  const u = await user('u');
  assert.equal(u.age_band, 'youth');
  assert.equal(u.guardian_required, true);
  assert.equal(u.guardian_consent_status, 'pending');
});
it('view preferences cannot grant access to another workspace', () => {
  assert.equal(workspaceFor(approved, 'partner'), 'volunteer');
  assert.equal(workspaceFor({
    role: 'restaurant',
    restaurant_id: 'r'
  }, 'volunteer'), 'partner');
});
