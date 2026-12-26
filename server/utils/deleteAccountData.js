const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const deleteAccountData = async (
  { uid, email },
  { Buyer, Farmer, Product, firebaseAuth }
) => {
  const normalizedEmail = typeof email === 'string' ? email.trim() : '';
  const emailCondition = normalizedEmail
    ? new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i')
    : null;
  const profileIdentity = [
    { uid },
    ...(emailCondition ? [{ email: emailCondition }] : [])
  ];
  const productIdentity = [
    { farmerUid: uid },
    ...(emailCondition ? [{ farmerEmail: emailCondition }] : [])
  ];

  const mongoResults = await Promise.allSettled([
    Buyer.deleteMany({ $or: profileIdentity }),
    Farmer.deleteMany({ $or: profileIdentity }),
    Product.deleteMany({ $or: productIdentity })
  ]);
  const mongoFailure = mongoResults.find((result) => result.status === 'rejected');
  if (mongoFailure) {
    const error = new Error('MongoDB account data deletion failed');
    error.stage = 'mongodb';
    error.cause = mongoFailure.reason;
    throw error;
  }

  try {
    await firebaseAuth.deleteUser(uid);
  } catch (cause) {
    if (cause.code === 'auth/user-not-found') return;

    const error = new Error('Firebase account deletion failed');
    error.stage = 'firebase';
    error.cause = cause;
    throw error;
  }
};

module.exports = deleteAccountData;
