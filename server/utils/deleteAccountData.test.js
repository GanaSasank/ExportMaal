const test = require('node:test');
const assert = require('node:assert/strict');
const deleteAccountData = require('./deleteAccountData');

const createModel = (calls, name, failure) => ({
  deleteMany: async (filter) => {
    calls.push({ name, filter });
    if (failure) throw failure;
  }
});

const createDependencies = (calls, options = {}) => ({
  Buyer: createModel(calls, 'Buyer', options.mongoFailure),
  Farmer: createModel(calls, 'Farmer'),
  Product: createModel(calls, 'Product'),
  firebaseAuth: {
    deleteUser: async (uid) => {
      calls.push({ name: 'FirebaseAuth', uid });
      if (options.firebaseFailure) throw options.firebaseFailure;
    }
  }
});

test('deletes profiles, farmer products, and the authenticated Firebase user', async () => {
  const calls = [];

  await deleteAccountData(
    { uid: 'user-123', email: 'User+test@example.com' },
    createDependencies(calls)
  );

  assert.deepEqual(calls.map(({ name }) => name), [
    'Buyer',
    'Farmer',
    'Product',
    'FirebaseAuth'
  ]);
  assert.deepEqual(calls[0].filter, {
    $or: [
      { uid: 'user-123' },
      { email: /^User\+test@example\.com$/i }
    ]
  });
  assert.deepEqual(calls[2].filter, {
    $or: [
      { farmerUid: 'user-123' },
      { farmerEmail: /^User\+test@example\.com$/i }
    ]
  });
  assert.equal(calls[3].uid, 'user-123');
});

test('does not delete the Firebase user if MongoDB cleanup fails', async () => {
  const calls = [];
  const dependencies = createDependencies(calls, {
    mongoFailure: new Error('database unavailable')
  });

  await assert.rejects(
    deleteAccountData(
      { uid: 'user-123', email: 'user@example.com' },
      dependencies
    ),
    (error) => error.stage === 'mongodb'
  );
  assert.equal(calls.some(({ name }) => name === 'FirebaseAuth'), false);
});

test('reports Firebase deletion failure after MongoDB cleanup completes', async () => {
  const calls = [];
  const dependencies = createDependencies(calls, {
    firebaseFailure: Object.assign(new Error('Firebase unavailable'), {
      code: 'auth/internal-error'
    })
  });

  await assert.rejects(
    deleteAccountData(
      { uid: 'user-123', email: 'user@example.com' },
      dependencies
    ),
    (error) => error.stage === 'firebase'
  );
  assert.deepEqual(calls.map(({ name }) => name), [
    'Buyer',
    'Farmer',
    'Product',
    'FirebaseAuth'
  ]);
});

test('treats an already missing Firebase user as completed deletion', async () => {
  const calls = [];
  const dependencies = createDependencies(calls, {
    firebaseFailure: Object.assign(new Error('not found'), {
      code: 'auth/user-not-found'
    })
  });

  await assert.doesNotReject(
    deleteAccountData(
      { uid: 'user-123' },
      dependencies
    )
  );
  assert.deepEqual(calls[0].filter, { $or: [{ uid: 'user-123' }] });
  assert.deepEqual(calls[1].filter, { $or: [{ uid: 'user-123' }] });
  assert.deepEqual(calls[2].filter, { $or: [{ farmerUid: 'user-123' }] });
});
