const { parsePhoneNumberFromString } = require('libphonenumber-js/max');

const normalizePhone = (value) => String(value || '')
  .trim()
  .replace(/[^\d+]/g, '')
  .replace(/(?!^)\+/g, '');

const validateName = (value) => {
  const name = typeof value === 'string' ? value.trim() : '';
  if (name.length < 2) return 'Full name must contain at least 2 characters';
  if (name.length > 100) return 'Full name must be 100 characters or fewer';
  if (!/^[\p{L}][\p{L}\p{M} .'-]*$/u.test(name)) {
    return 'Full name contains invalid characters';
  }
  return null;
};

const validateEmail = (value) => {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  const atIndex = email.indexOf('@');
  if (!email) return 'Email is required';
  if (
    email.length > 254 ||
    atIndex < 1 ||
    atIndex !== email.lastIndexOf('@') ||
    atIndex > 64
  ) {
    return 'Enter a valid email address';
  }
  const localPart = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  const labels = domain.split('.');
  const localPattern = /^[A-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i;
  const domainLabelPattern = /^[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?$/i;
  const topLevelDomainPattern = /^(?:[A-Z]{2,63}|XN--[A-Z0-9-]{2,59})$/i;
  if (
    localPart.length > 64 ||
    !localPattern.test(localPart) ||
    domain.length > 253 ||
    labels.length < 2 ||
    labels.some((label) => !domainLabelPattern.test(label)) ||
    !topLevelDomainPattern.test(labels[labels.length - 1])
  ) {
    return 'Enter a valid email address';
  }
  return null;
};

const validatePhone = (value) => {
  const phone = normalizePhone(value);
  const digits = phone.replace(/\D/g, '');
  if (!phone || !/^\+?\d+$/.test(phone)) return 'Enter a valid phone number';
  if (digits.length < 10 || digits.length > 15) {
    return 'Phone number must contain 10 to 15 digits';
  }
  return null;
};

const validateInternationalPhone = (value) => {
  const phone = typeof value === 'string' ? value.trim() : '';
  const parsed = phone ? parsePhoneNumberFromString(phone) : null;
  if (
    !parsed ||
    parsed.ext ||
    !parsed.isValid() ||
    parsed.number !== normalizePhone(phone)
  ) {
    return 'Enter a valid phone number with its country calling code';
  }
  return null;
};

module.exports = {
  normalizePhone,
  validateName,
  validateEmail,
  validatePhone,
  validateInternationalPhone
};
