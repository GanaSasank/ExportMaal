const express = require('express');
const Buyer = require('../models/Buyer');
const Farmer = require('../models/Farmer');
const Product = require('../models/Product');
const {
  firebaseAuth,
  requireVerifiedEmail
} = require('../middleware/firebaseAuth');
const deleteAccountData = require('../utils/deleteAccountData');

const router = express.Router();

router.delete('/me', requireVerifiedEmail, async (req, res) => {
  if (req.body?.confirmation !== 'Delete') {
    return res.status(400).json({
      message: 'Type Delete to confirm account deletion'
    });
  }

  try {
    await deleteAccountData(req.firebaseUser, {
      Buyer,
      Farmer,
      Product,
      firebaseAuth
    });
    res.status(204).end();
  } catch (error) {
    console.error(
      `Account deletion failed during ${error.stage || 'unknown'} cleanup:`,
      error.cause?.message || error.message
    );

    if (error.stage === 'mongodb') {
      return res.status(500).json({
        message: 'Unable to remove all account data from MongoDB. Your Firebase account has not been deleted; please retry.'
      });
    }

    if (error.stage === 'firebase') {
      return res.status(502).json({
        message: 'Your MongoDB account data was deleted, but Firebase account deletion failed. Please retry to finish deleting your account.'
      });
    }

    return res.status(500).json({ message: 'Unable to delete your account' });
  }
});

module.exports = router;
