// Authenticated, transactional enrollment. No client-selected role/status is used.
const {
  HttpsError
} = require('firebase-functions/v1/https');
const {
  FieldValue
} = require('firebase-admin/firestore');
const {
  rolesOf,
  canVolunteer
} = require('./lib/accountWorkspaces');
const TYPES = new Set(['restaurant', 'church', 'community_garden', 'school', 'grocer', 'cafe', 'caterer', 'corporate_kitchen', 'food_bank', 'hotel', 'other']);
const text = (value, max = 200) => typeof value === 'string' ? value.trim().slice(0, max) : '';
function birthDate(value, now) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new HttpsError('invalid-argument', 'Enter your date of birth.');
  const date = new Date(value + 'T12:00:00Z');
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value || date > now) throw new HttpsError('invalid-argument', 'Enter a valid date of birth.');
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  if (now.getUTCMonth() < date.getUTCMonth() || now.getUTCMonth() === date.getUTCMonth() && now.getUTCDate() < date.getUTCDate()) age--;
  if (age < 5 || age > 120) throw new HttpsError('invalid-argument', 'Enter a valid date of birth.');
  return {
    dob: value,
    age_band: age < 13 ? 'under_13' : age < 18 ? 'youth' : 'adult',
    guardian_required: age < 18,
    guardian_consent_status: age < 18 ? 'pending' : 'not_required'
  };
}
async function enrollAccountWorkspace(db, data, uid, {
  now = new Date()
} = {}) {
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  if (!['partner', 'volunteer'].includes(data?.mode)) throw new HttpsError('invalid-argument', 'Choose Volunteer or Partner.');
  const userRef = db.doc(`users/${uid}`);
  return db.runTransaction(async tx => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) throw new HttpsError('failed-precondition', 'Finish your account profile first.');
    const user = userSnap.data();
    if (user.disabled || user.deleted || user.deleted_at || user.merged_into || ['disabled', 'deleted', 'suspended', 'rejected'].includes(user.member_status)) throw new HttpsError('permission-denied', 'This account is unavailable.');
    const roles = rolesOf(user);
    if (data.mode === 'volunteer') {
      if (canVolunteer(user)) return {
        workspace: 'volunteer',
        alreadyEnrolled: true
      };
      if (!roles.some(r => ['restaurant', 'partner'].includes(r))) throw new HttpsError('failed-precondition', 'This account cannot enroll in that workspace.');
      const identity = birthDate(user.dob || data.dob, now);
      const name = text(data.name),
        phone = text(data.phone, 40);
      if (!name || phone.replace(/\D/g, '').length < 7) throw new HttpsError('invalid-argument', 'Enter your name and contact phone.');
      const chapterId = text(user.chapter_id || data.chapter_id);
      if (!chapterId || chapterId.includes('/')) throw new HttpsError('invalid-argument', 'Choose a chapter.');
      const chapter = await tx.get(db.doc(`chapters/${chapterId}`));
      if (!chapter.exists) throw new HttpsError('invalid-argument', 'Choose an available chapter.');
      tx.update(userRef, {
        ...identity,
        name,
        phone,
        chapter_id: chapterId,
        chapter_name: chapter.data().name || user.chapter_name || '',
        roles: Array.from(new Set([...(Array.isArray(user.roles) ? user.roles : []), 'member'])),
        member_status: 'pending',
        updated_at: FieldValue.serverTimestamp()
      });
      return {
        workspace: 'volunteer',
        status: 'pending'
      };
    }
    const details = data.organization || {};
    const name = text(details.name),
      address = text(details.address, 500),
      phone = text(details.phone, 40);
    const partnerType = text(details.partner_type) || 'other';
    if (!name || !address || phone.replace(/\D/g, '').length < 7 || !TYPES.has(partnerType)) throw new HttpsError('invalid-argument', 'Enter an organization name, address, contact phone, and type.');
    // A partner has its own record, but onboarding cannot move an existing
    // volunteer/officer to a different chapter or grant chapter privileges.
    const chapterId = text(user.chapter_id || details.chapter_id);
    if (!chapterId || chapterId.includes('/')) throw new HttpsError('invalid-argument', 'Choose a chapter.');
    if (details.chapter_id && user.chapter_id && details.chapter_id !== user.chapter_id) throw new HttpsError('invalid-argument', 'Use your current chapter for this organization. Contact BetterNature to link another chapter.');
    const chapter = await tx.get(db.doc(`chapters/${chapterId}`));
    if (!chapter.exists) throw new HttpsError('invalid-argument', 'Choose an available chapter.');
    const rid = user.restaurant_id || uid;
    if (typeof rid !== 'string' || rid.includes('/')) throw new HttpsError('failed-precondition', 'Your partner profile needs team assistance.');
    const partnerRef = db.doc(`restaurants/${rid}`),
      existing = await tx.get(partnerRef);
    if (existing.exists && existing.data().user_id !== uid) throw new HttpsError('permission-denied', 'That organization belongs to another account.');
    if (user.restaurant_id && !existing.exists) throw new HttpsError('failed-precondition', 'Your partner profile needs team assistance.');
    const draft = {
      user_id: uid,
      name,
      business_name: name,
      address,
      phone,
      contact_name: text(details.contact_name) || user.name || '',
      email: user.email || '',
      chapter_id: chapterId,
      chapter_name: chapter.data().name || user.chapter_name || '',
      partner_type: partnerType,
      status: 'pending',
      created_at: FieldValue.serverTimestamp()
    };
    const record = existing.exists ? existing.data() : draft;
    if (!existing.exists) tx.create(partnerRef, record);
    tx.update(userRef, {
      restaurant_id: rid,
      restaurant_status: record.status || 'pending',
      partner_type: record.partner_type || partnerType,
      business_name: record.business_name || record.name || name,
      restaurant_complete: !!(record.address && (record.business_name || record.name) && record.phone),
      roles: Array.from(new Set([...(Array.isArray(user.roles) ? user.roles : []), 'partner'])),
      ...(!user.chapter_id ? {
        chapter_id: chapterId,
        chapter_name: record.chapter_name
      } : {}),
      participation_intent: 'both',
      updated_at: FieldValue.serverTimestamp()
    });
    return {
      workspace: 'partner',
      restaurantId: rid,
      status: record.status || 'pending',
      alreadyEnrolled: existing.exists
    };
  });
}
module.exports = {
  enrollAccountWorkspace
};
