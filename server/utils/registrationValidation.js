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
  if (!email) return 'Email is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email)) return 'Enter a valid email address';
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

module.exports = { normalizePhone, validateName, validateEmail, validatePhone };
