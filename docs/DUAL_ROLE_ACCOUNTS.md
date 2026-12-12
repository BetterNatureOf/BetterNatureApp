# Volunteer and partner on one account

A person can volunteer and represent one food-donating organization with the same login. The workspace switch changes navigation only; it never changes roles or approvals.

- New members choose **I want to do both**, finish their personal signup, then receive organization setup automatically. They can close it and use **Add organization** later.
- Existing volunteers choose **Add organization** in the account bar.
- Existing partners choose **Start volunteering**, provide personal identity details, and submit for member review.
- Dual-role accounts switch **Volunteer / Partner** in the account bar. Web remembers the last selected view per user. Both views retain their original history.

## Authority and review

`enrollAccountWorkspace` is authenticated and transactional. It uses the token UID, creates an owned `restaurants/{uid}` record once, and adds only the requested participation role. Retries preserve an existing organization, approval state, primary role, and history. Enrollment cannot move an existing account to another chapter. This initial flow supports one linked organization per account.

New organizations start pending. Adding volunteer access to a partner starts member approval pending. Business approval does not satisfy volunteer ID, agreement, driver, or guardian requirements. Dual-role volunteers may receive dispatch offers only after the existing volunteer checks pass. Donors still cannot accept their own donation.

Partner actions continue to require partner approval and the partner agreement. A pending volunteer can still use their independently approved partner portal. Account disabling blocks both views.

## Verification and release

- `node --test tests/account-workspaces-client.cjs`: actual store and client verification gate behavior.
- `npm run test:rules`: Firestore/Storage suites, transactional enrollment, and dual-role dispatch.
- `npm run test:engine`: the same service tests through the Worker Firestore adapter.
- `scripts/verify-account-workspaces.cjs`: demo-only Auth/Firestore + local Worker + exported web app, desktop and mobile enrollment, view switching/reload, approval isolation, and full Both signup. It rejects production project IDs and non-local preview URLs.

Deploy the rescue-engine Worker (new callable) and reviewed Firestore rules before publishing the app that calls it. The public site's Both signup link points to `#/signup?intent=both`. Native uses the same screens; a physical-device acceptance run remains separate from browser verification.
