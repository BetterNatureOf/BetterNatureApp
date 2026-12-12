const {
  test
} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path'),
  Module = require('node:module');
const {
  transformFileSync
} = require('@babel/core');
function load(file, stubs = {}) {
  const filename = path.resolve(file),
    m = new Module(filename, module);
  m.filename = filename;
  m.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = m.require.bind(m);
  m.require = name => Object.hasOwn(stubs, name) ? stubs[name] : original(name);
  const {
    code
  } = transformFileSync(filename, {
    babelrc: false,
    configFile: false,
    plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')]
  });
  m._compile(code, filename);
  return m.exports;
}
test('workspace changes leave authorization, approvals, session and the other profile intact', () => {
  const values = new Map();
  global.window = {
    localStorage: {
      getItem: k => values.get(k),
      setItem: (k, v) => values.set(k, v)
    },
    location: {
      pathname: '/',
      search: ''
    },
    history: {
      replaceState(_a, _b, v) {
        this.path = v;
      }
    }
  };
  const store = load('src/store/authStore.js').default;
  const user = {
    id: 'u',
    role: 'member',
    roles: ['partner'],
    restaurant_id: 'r',
    member_status: 'approved',
    restaurant_status: 'pending',
    name: 'Person'
  };
  store.getState().setUser(user);
  store.getState().setSession({
    token: 'fixture'
  });
  store.getState().setWorkspace('partner');
  assert.equal(store.getState().workspace, 'partner');
  assert.deepEqual(store.getState().user, user);
  assert.equal(store.getState().role, 'member');
  assert.deepEqual(store.getState().session, {
    token: 'fixture'
  });
  assert.equal(window.history.path, '/#/restaurant');
  store.getState().setUser({
    ...user,
    name: 'Updated'
  });
  assert.equal(store.getState().workspace, 'partner');
  store.getState().signOut();
  store.getState().setUser(user);
  assert.equal(store.getState().workspace, 'partner', 'remember only this account’s view');
  store.getState().setUser({
    id: 'other',
    role: 'member'
  });
  assert.equal(store.getState().workspace, 'volunteer');
  store.getState().setWorkspace('partner');
  assert.equal(store.getState().workspace, 'volunteer', 'cannot grant partner access');
  store.getState().setUser(user);
  store.getState().setUser({
    ...user,
    roles: []
  });
  assert.equal(store.getState().workspace, 'volunteer', 'revoked role removes its view');
  delete global.window;
});
test('dual-role people need volunteer verification, while partner posting uses its own agreement/gate', () => {
  const {
    requireVerifiedId
  } = load('src/services/idGate.js', {
    'react-native': {
      Platform: {
        OS: 'web'
      }
    },
    './ui': {
      confirm: async () => false
    }
  });
  const dual = {
    role: 'member',
    roles: ['partner'],
    restaurant_id: 'r',
    restaurant_status: 'approved'
  };
  assert.equal(requireVerifiedId(dual), false);
  assert.equal(requireVerifiedId(dual, null, {
    purpose: 'partner'
  }), true);
  const approved = {
    ...dual,
    verification_status: 'approved',
    contract_volunteer_signed: true,
    driver_setup_complete: true
  };
  assert.equal(requireVerifiedId(approved), true);
  for (const field of ['verification_status', 'contract_volunteer_signed', 'driver_setup_complete']) assert.equal(requireVerifiedId({
    ...approved,
    [field]: null
  }), false);
});
