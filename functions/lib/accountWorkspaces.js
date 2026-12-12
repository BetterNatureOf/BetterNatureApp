// View selection never changes authorization roles or approval state.
const VOLUNTEER_ROLES = ['member', 'executive', 'admin', 'super_admin', 'chapter_president', 'chapter_pres', 'chapter_vp', 'chapter_treas', 'chapter_vol_coord', 'chapter_sec'];
const rolesOf = user => user ? [user.role || 'member', ...(Array.isArray(user.roles) ? user.roles : [])] : [];
const canVolunteer = user => rolesOf(user).some(role => VOLUNTEER_ROLES.includes(role));
const canPartner = user => !!user && rolesOf(user).some(role => ['restaurant', 'partner'].includes(role)) && !!user.restaurant_id;
function workspaceFor(user, preferred) {
  if (preferred === 'partner' && canPartner(user)) return 'partner';
  if (preferred === 'volunteer' && canVolunteer(user)) return 'volunteer';
  if (user?.role === 'restaurant' && canPartner(user)) return 'partner';
  return canVolunteer(user) ? 'volunteer' : 'partner';
}
module.exports = {
  rolesOf,
  canVolunteer,
  canPartner,
  workspaceFor,
  VOLUNTEER_ROLES
};
