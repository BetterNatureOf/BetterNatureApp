// Local demo emulators only. Never creates or edits a production account.
const {
  chromium
} = require('../website/node_modules/playwright');
const assert = require('node:assert/strict');
const {
  createRequire
} = require('node:module');
const req = createRequire(require.resolve('../functions/package.json'));
const admin = req('firebase-admin');
const project = process.env.GCLOUD_PROJECT,
  base = process.env.BN_APP_PREVIEW || 'http://127.0.0.1:8086/';
if (!project?.startsWith('demo-') || !process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST || !['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw Error('Requires demo project, local emulators and local app URL');
admin.initializeApp({
  projectId: project
});
const db = admin.firestore(),
  auth = admin.auth(),
  password = 'workspace-fixture-123';
const signed = {
  signed: true,
  version: 1,
  signed_name: 'Demo fixture'
};
async function seed(uid, profile) {
  const email = `${uid}@demo.betternature.test`;
  try {
    await auth.createUser({
      uid,
      email,
      password,
      emailVerified: true
    });
  } catch (e) {
    if (e.code !== 'auth/uid-already-exists' && e.code !== 'auth/email-already-exists') throw e;
  }
  await db.doc(`users/${uid}`).set({
    id: uid,
    name: uid,
    email,
    chapter_id: 'ch-memphis',
    chapter_name: 'Memphis',
    phone: '9015550190',
    profile_complete: true,
    contract_volunteer: signed,
    contract_restaurant: signed,
    ...profile
  });
  return email;
}
(async () => {
  await db.doc('chapters/ch-memphis').set({
    status: 'active',
    name: 'Memphis',
    city: 'Memphis',
    state: 'TN',
    country: 'USA'
  });
  await db.doc('restaurants/ws-volunteer').delete();
  const volunteerEmail = await seed('ws-volunteer', {
    role: 'member',
    member_status: 'approved',
    verification_status: 'approved',
    contract_volunteer_signed: true,
    driver_setup_complete: true,
    meals_rescued: 120
  });
  const partnerEmail = await seed('ws-partner', {
    role: 'restaurant',
    roles: [],
    restaurant_id: 'ws-org',
    restaurant_status: 'approved',
    member_status: 'approved',
    business_name: 'Fixture Donor',
    restaurant_complete: true
  });
  await db.doc('restaurants/ws-org').set({
    user_id: 'ws-partner',
    name: 'Fixture Donor',
    phone: '9015550190',
    address: 'A fixture address',
    status: 'approved',
    chapter_id: 'ch-memphis'
  });
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });
  try {
    for (const [width, email] of [[1280, volunteerEmail], [390, partnerEmail]]) {
      const p = await b.newPage({
          viewport: {
            width,
            height: 950
          }
        }),
        errors = [];
      p.on('pageerror', e => errors.push(e.message));
      await p.goto(base + '#/login');
      await p.getByLabel('Email', {
        exact: true
      }).fill(email);
      await p.getByLabel('Password', {
        exact: true
      }).fill(password);
      await p.getByRole('button', {
        name: 'Sign in',
        exact: true
      }).click();
      if (width === 1280) {
        await p.getByRole('button', {
          name: 'Add organization',
          exact: true
        }).click();
        await p.getByLabel('Organization name', {
          exact: true
        }).fill('Fixture Community Kitchen');
        await p.getByLabel('Organization address', {
          exact: true
        }).fill('123 Fixture St, Memphis, TN 38103');
        await p.getByLabel('Contact phone', {
          exact: true
        }).fill('9015550100');
        await p.getByRole('button', {
          name: 'Submit organization for review',
          exact: true
        }).click();
        await p.getByText('Application pending', {
          exact: true
        }).waitFor();
        let u = (await db.doc('users/ws-volunteer').get()).data();
        assert.equal(u.name, 'ws-volunteer');
        assert.equal(u.meals_rescued, 120);
        assert.equal(u.member_status, 'approved');
        assert.equal(u.restaurant_status, 'pending');
        assert.equal(u.restaurant_id, 'ws-volunteer');
        await p.getByRole('button', {
          name: 'Volunteer',
          exact: true
        }).click();
        await p.getByRole('tab', {
          name: 'Home',
          exact: true
        }).waitFor();
        assert.match(p.url(), /#\/home/);
        await p.getByRole('button', {
          name: 'Partner',
          exact: true
        }).click();
        await p.getByText('Application pending', {
          exact: true
        }).waitFor();
        await p.reload();
        await p.getByText('Application pending', {
          exact: true
        }).waitFor();
        assert.equal(await p.getByRole('button', {
          name: 'Partner',
          exact: true
        }).getAttribute('aria-pressed'), 'true');
        await db.doc('restaurants/ws-volunteer').update({
          status: 'approved'
        });
        await p.getByRole('button', {
          name: 'Check again',
          exact: true
        }).click();
        await p.getByText('Offer food →', {
          exact: true
        }).first().waitFor();
      } else {
        await p.getByRole('button', {
          name: 'Start volunteering',
          exact: true
        }).click();
        await p.getByLabel('Your full name', {
          exact: true
        }).fill('Partner Person');
        await p.getByLabel('Date of birth', {
          exact: true
        }).fill('2000-01-01');
        await p.getByRole('button', {
          name: 'Add volunteer access',
          exact: true
        }).click();
        await p.getByRole('button', {
          name: 'Volunteer',
          exact: true
        }).waitFor();
        let u = (await db.doc('users/ws-partner').get()).data();
        assert.equal(u.role, 'restaurant');
        assert.equal(u.member_status, 'pending');
        assert.equal(u.restaurant_status, 'approved');
        assert.ok(u.roles.includes('member'));
        await p.getByRole('button', {
          name: 'Partner',
          exact: true
        }).click();
        await p.getByText('Offer food →', {
          exact: true
        }).first().waitFor();
        await p.getByRole('button', {
          name: 'Volunteer',
          exact: true
        }).click();
        await p.getByText('Application pending', {
          exact: true
        }).waitFor();
        assert.equal(await p.getByRole('tab', {
          name: 'Home',
          exact: true
        }).count(), 0, 'pending member cannot use volunteer tabs');
      }
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await p.waitForTimeout(700);
      await p.screenshot({
        path: `/tmp/bn-account-workspaces-${width}.png`
      });
      assert.deepEqual(errors, []);
      await p.close();
      console.log(`${width}px: one-account enrollment, separate approvals, view switching and fit passed`);
    }
    const p = await b.newPage({
      viewport: {
        width: 390,
        height: 950
      }
    });
    await p.goto(base);
    await p.getByRole('button', {
      name: /I want to do both/
    }).click();
    assert.equal(await p.getByRole('radio', {
      name: 'Volunteer + Partner',
      exact: true
    }).getAttribute('aria-checked'), 'true');
    const signupEmail = `ws-both-${Date.now()}@demo.betternature.test`;
    await p.getByLabel('Full Name', {
      exact: true
    }).fill('Both Fixture Person');
    await p.getByLabel('Email', {
      exact: true
    }).fill(signupEmail);
    await p.getByLabel('Password', {
      exact: true
    }).fill(password);
    await p.getByLabel('Phone *', {
      exact: true
    }).fill('901' + String(Date.now()).slice(-7));
    await p.getByLabel('Date of birth', {
      exact: true
    }).fill('2000-01-01');
    await p.getByPlaceholder('Start typing a city…').fill('Memphis');
    await p.getByLabel('State *', {
      exact: true
    }).fill('TN');
    await p.getByLabel('ZIP code', {
      exact: true
    }).fill('38103');
    await p.getByRole('button', {
      name: 'Next',
      exact: true
    }).click();
    await p.getByText('Choose your chapter', {
      exact: true
    }).waitFor();
    await p.getByText('Memphis', {
      exact: true
    }).first().click();
    await p.getByRole('button', {
      name: 'Next',
      exact: true
    }).click();
    await p.getByText('Skip for now (you can upload later in Settings → Verify ID)', {
      exact: true
    }).click();
    await p.getByText('Add your organization', {
      exact: true
    }).waitFor();
    await p.getByLabel('Organization name', {
      exact: true
    }).fill('Both Fixture Garden');
    await p.getByLabel('Organization address', {
      exact: true
    }).fill('456 Fixture St, Memphis, TN');
    await p.getByRole('button', {
      name: 'Submit organization for review',
      exact: true
    }).click();
    await p.getByText('Add your organization', {
      exact: true
    }).waitFor({
      state: 'hidden'
    }).catch(async e => {
      console.error(await p.locator('body').innerText());
      throw e;
    });
    await p.getByRole('button', {
      name: 'Partner',
      exact: true
    }).waitFor();
    await p.getByText('Application pending', {
      exact: true
    }).waitFor();
    const created = await auth.getUserByEmail(signupEmail),
      profile = (await db.doc(`users/${created.uid}`).get()).data();
    assert.equal(profile.member_status, 'pending');
    assert.equal(profile.restaurant_status, 'pending');
    assert.equal(profile.participation_intent, 'both');
    assert.equal(profile.role, 'member');
    assert.ok(profile.roles.includes('partner'));
    assert.ok(!p.url().includes(password));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await p.waitForTimeout(700);
    await p.screenshot({
      path: '/tmp/bn-account-workspaces-both.png'
    });
    console.log('Both signup creates one account, opens organization setup, and retains independent pending approvals');
    await p.close();
  } finally {
    await b.close();
    await admin.app().delete();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
