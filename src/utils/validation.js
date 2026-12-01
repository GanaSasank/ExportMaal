export const normalizePhone = (value) => String(value || "")
  .trim()
  .replace(/[^\d+]/g, "")
  .replace(/(?!^)\+/g, "");

export const validateName = (value) => {
  const name = String(value || "").trim();
  if (name.length < 2) return "Full name must contain at least 2 characters.";
  if (name.length > 100) return "Full name must be 100 characters or fewer.";
  if (!/^[\p{L}][\p{L}\p{M} .'-]*$/u.test(name)) {
    return "Full name can contain only letters, spaces, apostrophes, periods, and hyphens.";
  }
  return "";
};

export const validateEmail = (value) => {
  const email = String(value || "").trim();
  if (!email) return "Email is required.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email)) {
    return "Enter a valid email address.";
  }
  return "";
};

export const validatePhone = (value) => {
  const phone = normalizePhone(value);
  const digits = phone.replace(/\D/g, "");
  if (!phone || !/^\+?\d+$/.test(phone)) {
    return "Enter a valid phone number.";
  }
  if (digits.length < 10 || digits.length > 15) {
    return "Phone number must contain 10 to 15 digits.";
  }
  return "";
};

export const validatePassword = (value) => {
  const password = String(value || "");
  if (password.length < 6) return "Password must be at least 6 characters.";
  if (password.length > 128) return "Password must be 128 characters or fewer.";
  if (/\s/.test(password)) return "Password cannot contain spaces.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password must contain at least one letter and one number.";
  }
  return "";
};
