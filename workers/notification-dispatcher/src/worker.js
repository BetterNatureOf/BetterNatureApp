// Notification dispatcher — runs on a Cloudflare Worker cron
// every minute. Pulls all `notifications_outbox` docs where
// status == 'queued', resolves the recipient server-side with the
// service account, fans out to push + email, and flips status to
// 'sent', 'failed' or 'rejected'.
//
// A2 refactor: outbox docs carry only { user_id, kind, title, body,
// url, data } — recipient contact details are NOT in the row. The
// dispatcher resolves /users/{user_id} to get email, push token and
// the per-kind preference flags before fanning out. This lets us
// lock /users reads to self/exec/pres in Firestore rules without
// starving the notification pipeline.
//
// R10 — the legacy-compat branch that honoured client-supplied
// channel/player_id/email directly has been REMOVED. It was an open
// authenticated-but-untrusted mail path (any signed-in user could
// queue an email to an arbitrary address). Any pre-A2 queued rows
// still carrying those fields are now flagged `rejected` with the
// reason `legacy_format_dropped`. Run scripts/drain-legacy-outbox.js
// once at deploy time to transition them safely.
//
// Required env (set in `wrangler secret put`):
//   FIRESTORE_PROJECT_ID      e.g. "better-nature-app"
//   GOOGLE_SERVICE_ACCOUNT    JSON blob of a service account with:
//                               roles/datastore.user           (Firestore REST)
//                               roles/firebaseauth.viewer      (projects.accounts.lookup
//                                                               — required by G3 to
//                                                               confirm emailVerified
//                                                               before delivering email)
//                             The identitytoolkit.users.get permission is covered by
//                             roles/firebaseauth.viewer. See docs:
//                               https://cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/lookup
//                               https://cloud.google.com/firebase/docs/projects/iam/roles-predefined-product
//   ONESIGNAL_APP_ID
//   ONESIGNAL_REST_API_KEY
//   RESEND_API_KEY            (or BREVO_API_KEY — see below)
//   EMAIL_FROM                e.g. "BetterNature <info@betternatureofficial.org>"
//
// To use Brevo instead of Resend, set BREVO_API_KEY and the
// dispatcher will switch automatically.

const FS_BASE = (projectId) =>
  `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;

// ---- Google service-account JWT (no deps; runs on Workers V8) ----
async function getAccessToken(env) {
  const sa = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT);
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claim = {
    iss: sa.client_email,
    // F8 + G3 — scopes:
    //   datastore          Firestore REST
    //   identitytoolkit    projects.accounts:lookup (the documented
    //                      scope for the Identity Toolkit endpoint
    //                      we call to confirm emailVerified)
    // The service account also needs IAM: roles/datastore.user AND
    // roles/firebaseauth.viewer (or equivalent). An earlier version
    // tried `auth/firebase` — not the documented scope for
    // identitytoolkit — which this review flagged as the deployed-
    // IAM gap.
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now, exp: now + 3600,
  };
  const enc = (o) => btoa(JSON.stringify(o))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const unsigned = `${enc(header)}.${enc(claim)}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToBuf(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false, ['sign'],
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const jwt = `${unsigned}.${arrayBufferToB64Url(sig)}`;
  const tok = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=' + jwt,
  }).then((r) => r.json());
  return tok.access_token;
}
function pemToBuf(pem) {
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr.buffer;
}
function arrayBufferToB64Url(buf) {
  let b = ''; const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i++) b += String.fromCharCode(bytes[i]);
  return btoa(b).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

// ---- Firestore REST helpers ----
async function listQueued(env, token) {
  const url = `${FS_BASE(env.FIRESTORE_PROJECT_ID)}:runQuery`;
  const body = {
    structuredQuery: {
      from: [{ collectionId: 'notifications_outbox' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' }, op: 'EQUAL',
          value: { stringValue: 'queued' },
        },
      },
      limit: 50,
    },
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => r.json());
  return (Array.isArray(res) ? res : []).filter((r) => r.document).map((r) => ({
    name: r.document.name,
    fields: unwrapFields(r.document.fields || {}),
  }));
}
function unwrapFields(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v.stringValue !== undefined) out[k] = v.stringValue;
    else if (v.timestampValue !== undefined) out[k] = v.timestampValue;
    else if (v.integerValue !== undefined) out[k] = parseInt(v.integerValue, 10);
    else if (v.booleanValue !== undefined) out[k] = v.booleanValue;
    else if (v.mapValue) out[k] = unwrapFields(v.mapValue.fields || {});
    else if (v.arrayValue) out[k] = (v.arrayValue.values || []).map((x) => unwrapFields({ x }).x);
    else out[k] = null;
  }
  return out;
}
async function patchStatus(env, token, name, status, error) {
  const fields = {
    status: { stringValue: status },
    sent_at: { timestampValue: new Date().toISOString() },
  };
  if (error) fields.error = { stringValue: String(error).slice(0, 480) };
  const url = `https://firestore.googleapis.com/v1/${name}?updateMask.fieldPaths=status&updateMask.fieldPaths=sent_at${error ? '&updateMask.fieldPaths=error' : ''}`;
  await fetch(url, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
}

// ---- Senders ----
async function pickupAlertTtl(env, token, pickupId) {
  if (typeof pickupId !== 'string' || !pickupId || pickupId.includes('/')) return 0;
  const url = `${FS_BASE(env.FIRESTORE_PROJECT_ID)}/pickups/${encodeURIComponent(pickupId)}`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (res.status === 404) return 0;
  if (!res.ok) throw new Error(`Could not check rescue availability (${res.status})`);
  const pickup = unwrapFields((await res.json()).fields || {});
  if (pickup.status !== 'available' || pickup.claimed_by || pickup.safety_hold ||
      pickup.verified_by_restaurant_at) return 0;
  const cutoff = Math.min(Date.parse(pickup.destination_confirmation?.pickup_by ?? pickup.pickup_window_until),
    Date.parse(pickup.destination_confirmation?.arrival_by));
  return Math.min(3600, Math.floor((cutoff - Date.now()) / 1000));
}

async function sendPush(env, doc, ttl) {
  const body = {
    app_id: env.ONESIGNAL_APP_ID,
    include_player_ids: [doc.fields.player_id],
    headings: { en: doc.fields.title || 'BetterNature' },
    contents: { en: doc.fields.body || '' },
    url: safeUrl(doc.fields.url) || undefined,
    data: doc.fields.data || {},
    ...(ttl ? { ttl, idempotency_key: doc.fields.idempotency_key } : {}),
  };
  const r = await fetch('https://onesignal.com/api/v1/notifications', {
    method: 'POST',
    headers: {
      authorization: `Basic ${env.ONESIGNAL_REST_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`OneSignal ${r.status}: ${await r.text()}`);
}

async function sendEmail(env, doc) {
  // Title, name and link can come from user-written docs (e.g. a donor broadcast),
  // so everything that reaches the HTML is escaped and the link is restricted to
  // our own domains.
  const subject = String(doc.fields.title || 'BetterNature').replace(/[\r\n]+/g, ' ').slice(0, 200);
  const greeting = doc.fields.name ? `Hi ${escape(doc.fields.name)},` : 'Hi,';
  const link = safeUrl(doc.fields.url);
  const cta = link
    ? `<p style="margin:24px 0"><a href="${escape(link)}" style="background:#1B3A2D;color:#FFF;text-decoration:none;padding:12px 18px;border-radius:999px;display:inline-block;font-weight:700">Open in BetterNature</a></p>`
    : '';
  const html = `
    <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1B3A2D">
      <h2 style="margin:0 0 8px;font-size:24px;color:#1B3A2D">${escape(subject)}</h2>
      <p style="margin:0 0 12px;color:#5A574F">${greeting}</p>
      <p style="margin:0 0 12px;color:#1B3A2D;line-height:1.5;white-space:pre-line">${escape(doc.fields.body || '')}</p>
      ${cta}
      <hr style="margin:24px 0;border:none;border-top:1px solid #EDE7D6"/>
      <p style="font-size:12px;color:#7A766C">BetterNature · EIN 99-4028399 · You can change notification preferences in the app at any time.</p>
    </div>`;

  // Resend preferred; Brevo fallback.
  if (env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [doc.fields.email],
        subject,
        html,
      }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
    return;
  }
  if (env.BREVO_API_KEY) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: parseFrom(env.EMAIL_FROM),
        to: [{ email: doc.fields.email, name: doc.fields.name || '' }],
        subject,
        htmlContent: html,
      }),
    });
    if (!r.ok) throw new Error(`Brevo ${r.status}: ${await r.text()}`);
    return;
  }
  throw new Error('Neither RESEND_API_KEY nor BREVO_API_KEY is set');
}
function escape(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const APP_ORIGIN = 'https://app.betternatureofficial.org';
// Only https links on betternatureofficial.org (or app-relative paths) are allowed
// into a push or email. Anything else is dropped rather than sent.
function safeUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const v = raw.trim();
  try {
    const u = v.startsWith('/') && !v.startsWith('//') ? new URL(v, APP_ORIGIN) : new URL(v);
    if (u.protocol !== 'https:') return '';
    if (u.hostname !== 'betternatureofficial.org' && !u.hostname.endsWith('.betternatureofficial.org')) return '';
    return u.toString();
  } catch {
    return '';
  }
}
function parseFrom(raw) {
  const m = /^(.+?)\s*<(.+?)>$/.exec(raw || '');
  return m ? { name: m[1], email: m[2] } : { email: raw };
}

// Preference key for a given kind.
//
// R11 — this map MUST match src/config/notifications.js
// prefKeyForKind(). Both sides have been consolidated to the same
// explicit kind list; adding a kind requires editing both files.
// Unknown kinds default to notif_general on both sides.
function prefKeyForKind(kind) {
  if (kind === 'pickup' || kind === 'pickup_alert' || kind === 'pickup_reminder') return 'notif_pickup';
  if (kind === 'volunteer' || kind === 'event') return 'notif_volunteer';
  return 'notif_general';
}

// Recipient lookup outcome: distinguishes "no such user" (terminal)
// from a transient lookup outage (retry) so we never mark a job as
// sent when we couldn't actually learn whether it was deliverable.
async function fetchRecipient(env, token, uid) {
  if (!uid) return { kind: 'missing' };
  const url = `${FS_BASE(env.FIRESTORE_PROJECT_ID)}/users/${uid}`;
  try {
    const r = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
    if (r.status === 404) return { kind: 'missing' };
    if (!r.ok) return { kind: 'transient', code: r.status };
    const body = await r.json();
    return { kind: 'ok', data: unwrapFields(body.fields || {}) };
  } catch (e) {
    return { kind: 'transient', code: 0, message: e?.message || 'network' };
  }
}

// F8 — resolve the authoritative Firebase Auth record for the
// recipient. The Auth record's email + emailVerified fields are
// the trust boundary for the delivery address. A /users.email that
// was seeded at signup from an unverified token stays unverified
// until the user clicks the verify link; we must not deliver until
// Auth confirms. Identity Toolkit REST exposes this at
// projects/<id>/accounts:lookup.
async function fetchAuthRecord(env, token, uid) {
  if (!uid) return { kind: 'missing' };
  const url = `https://identitytoolkit.googleapis.com/v1/projects/${env.FIRESTORE_PROJECT_ID}/accounts:lookup`;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ localId: [uid] }),
    });
    if (!r.ok) {
      // 400 "USER_NOT_FOUND" is terminal; other codes retry.
      if (r.status === 400) return { kind: 'missing' };
      return { kind: 'transient', code: r.status };
    }
    const body = await r.json();
    const u = (body.users || [])[0];
    if (!u) return { kind: 'missing' };
    return {
      kind: 'ok',
      email: u.email || null,
      emailVerified: u.emailVerified === true,
      disabled: u.disabled === true,
    };
  } catch (e) {
    return { kind: 'transient', code: 0, message: e?.message || 'auth_lookup_error' };
  }
}

function resolveChannels(user, kind, authRecord) {
  if (!user) return { push: false, email: false };
  const prefKey = prefKeyForKind(kind);
  const wantsKind = user[prefKey] !== false; // default true

  // Email delivery requires:
  //  (1) kind preference not off,
  //  (2) email consent not revoked,
  //  (3) Auth record reports emailVerified: true,
  //  (4) /users.email matches the Auth email (defense in depth —
  //      stale /users.email never selects a different address).
  const authEmail = authRecord?.email || null;
  const emailMatches =
    authRecord?.kind === 'ok' &&
    authEmail &&
    user.email &&
    String(user.email).toLowerCase() === String(authEmail).toLowerCase();
  const emailOk =
    wantsKind &&
    user.email_consent !== false &&
    authRecord?.emailVerified === true &&
    emailMatches;

  return {
    push:  wantsKind && user.push_enabled === true && !!user.onesignal_player_id,
    email: !!emailOk,
    player_id: user.onesignal_player_id || null,
    // Always use the Auth email as the delivery destination — never
    // the /users row, which can be stale or (historically) seeded
    // from an unverified token.
    email_addr: emailOk ? authEmail : null,
    name: user.name || '',
  };
}

const MAX_ATTEMPTS = 5;

// ---- Worker entry points ----
async function tick(env) {
  const token = await getAccessToken(env);
  const queued = await listQueued(env, token);
  for (const doc of queued) {
    try {
      // R10 — the pre-A2 legacy format is no longer honoured. Any
      // queued row carrying client-supplied channel/player_id/email
      // was writable by any signed-in user and is dropped as
      // `rejected` here. A one-shot drain script handles backlog.
      if (doc.fields.channel || doc.fields.player_id || doc.fields.email) {
        await patchStatus(env, token, doc.name, 'rejected', 'legacy_format_dropped');
        continue;
      }

      // Nearby-rescue alerts expire with the offer: skip once the
      // pickup is claimed, held, cancelled or past its cutoff, and
      // give OneSignal a TTL so an undelivered push dies with it.
      let ttl;
      if (doc.fields.kind === 'pickup_alert') {
        ttl = await pickupAlertTtl(env, token, doc.fields.data?.pickupId);
        if (!(ttl > 0)) {
          await patchStatus(env, token, doc.name, 'skipped', 'offer_closed');
          continue;
        }
      }

      const look = await fetchRecipient(env, token, doc.fields.user_id);
      if (look.kind === 'transient') {
        const attempts = (doc.fields.attempts || 0) + 1;
        if (attempts >= MAX_ATTEMPTS) {
          await patchStatus(env, token, doc.name, 'failed',
            `recipient_lookup_${look.code || look.message || 'error'}`);
        } else {
          await bumpAttempts(env, token, doc.name, attempts);
        }
        continue;
      }
      if (look.kind === 'missing') {
        await patchStatus(env, token, doc.name, 'rejected', 'recipient_missing');
        continue;
      }

      // F8 — resolve the authoritative Auth record alongside the
      // profile. A transient lookup failure retries; a missing
      // record is terminal.
      const authLook = await fetchAuthRecord(env, token, doc.fields.user_id);
      if (authLook.kind === 'transient') {
        const attempts = (doc.fields.attempts || 0) + 1;
        if (attempts >= MAX_ATTEMPTS) {
          await patchStatus(env, token, doc.name, 'failed',
            `auth_lookup_${authLook.code || authLook.message || 'error'}`);
        } else {
          await bumpAttempts(env, token, doc.name, attempts);
        }
        continue;
      }
      if (authLook.kind === 'missing' || authLook.disabled) {
        await patchStatus(env, token, doc.name, 'rejected',
          authLook.disabled ? 'recipient_disabled' : 'recipient_missing');
        continue;
      }

      const ch = resolveChannels(look.data, doc.fields.kind, authLook);

      // Track per-channel completion so a partial failure doesn't
      // silently discard the un-sent half.
      const already = doc.fields.channels_done || {};
      let push_done = already.push === true;
      let email_done = already.email === true;
      let push_err = null, email_err = null;

      if (ch.push && !push_done) {
        try {
          await sendPush(env, { fields: { ...doc.fields, player_id: ch.player_id } }, ttl);
          push_done = true;
        } catch (e) { push_err = e?.message || 'push_error'; }
      }
      if (ch.email && !email_done) {
        try {
          await sendEmail(env, { fields: { ...doc.fields, email: ch.email_addr, name: ch.name } });
          email_done = true;
        } catch (e) { email_err = e?.message || 'email_error'; }
      }

      const stillOutstanding = (ch.push && !push_done) || (ch.email && !email_done);
      const hasAnyChannel = ch.push || ch.email;

      if (stillOutstanding) {
        const attempts = (doc.fields.attempts || 0) + 1;
        if (attempts >= MAX_ATTEMPTS) {
          await patchStatus(env, token, doc.name, 'failed',
            [push_err && `push:${push_err}`, email_err && `email:${email_err}`].filter(Boolean).join(' | '));
        } else {
          await bumpAttempts(env, token, doc.name, attempts, { push: push_done, email: email_done });
        }
        continue;
      }

      // All eligible channels completed OR the user has no eligible
      // channel (push off AND email off). In-app bell is already
      // dropped by the client. Terminal state 'sent' is accurate in
      // both cases — the row has nothing left to do.
      await patchStatus(env, token, doc.name, hasAnyChannel ? 'sent' : 'no_channels', null);
    } catch (e) {
      console.warn('dispatch failed', doc.name, e);
      await patchStatus(env, token, doc.name, 'failed', e?.message);
    }
  }
  return { processed: queued.length };
}

async function bumpAttempts(env, token, name, attempts, channelsDone) {
  const fields = {
    attempts: { integerValue: String(attempts) },
    last_attempt_at: { timestampValue: new Date().toISOString() },
  };
  const masks = ['attempts', 'last_attempt_at'];
  if (channelsDone) {
    fields.channels_done = {
      mapValue: {
        fields: {
          push: { booleanValue: !!channelsDone.push },
          email: { booleanValue: !!channelsDone.email },
        },
      },
    };
    masks.push('channels_done');
  }
  const url = `https://firestore.googleapis.com/v1/${name}?` +
    masks.map((m) => `updateMask.fieldPaths=${m}`).join('&');
  await fetch(url, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
}

export default {
  async fetch(req, env) {
    // Manual trigger via curl: GET /tick?key=...
    const url = new URL(req.url);
    if (url.pathname === '/tick' && url.searchParams.get('key') === env.MANUAL_TRIGGER_KEY) {
      const out = await tick(env);
      return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } });
    }
    return new Response('notification-dispatcher\n');
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(tick(env));
  },
};
