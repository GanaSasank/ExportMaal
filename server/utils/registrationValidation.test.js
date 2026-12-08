const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateEmail,
  validateInternationalPhone
} = require('./registrationValidation');

test('requires a valid E.164 phone number for registration', () => {
  assert.equal(validateInternationalPhone('+919876543210'), null);
  assert.match(validateInternationalPhone('9876543210'), /country calling code/);
  assert.match(validateInternationalPhone('+91123'), /valid phone number/);
});

test('rejects malformed registration email addresses', () => {
  assert.equal(validateEmail('buyer@example.com'), null);
  assert.match(validateEmail('buyer..name@example.com'), /valid email/);
  assert.match(validateEmail('buyer@example..com'), /valid email/);
});
