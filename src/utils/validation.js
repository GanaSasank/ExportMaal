import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString
} from "libphonenumber-js/max";

export const normalizePhone = (value) => String(value || "")
  .trim()
  .replace(/[^\d+]/g, "")
  .replace(/(?!^)\+/g, "");

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

export const phoneCountries = getCountries()
  .map((country) => ({
    country,
    name: countryNames.of(country) || country,
    callingCode: getCountryCallingCode(country)
  }))
  .sort((first, second) => first.name.localeCompare(second.name));

const parseInternationalPhone = (value, country) => {
  if (!country || !String(value || "").trim()) return null;
  const parsed = parsePhoneNumberFromString(String(value).trim(), country);
  if (
    !parsed ||
    parsed.country !== country ||
    parsed.ext ||
    !parsed.isValid()
  ) return null;
  return parsed;
};

export const getInternationalPhone = (value, country) =>
  parseInternationalPhone(value, country)?.number || "";

export const validateInternationalPhone = (value, country) => {
  if (!country) return "Select your country and calling code.";
  if (!String(value || "").trim()) return "Phone number is required.";
  if (!parseInternationalPhone(value, country)) {
    return "Enter a valid phone number for the selected country.";
  }
  return "";
};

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
  const atIndex = email.indexOf("@");
  if (!email) return "Email is required.";
  if (
    email.length > 254 ||
    atIndex < 1 ||
    atIndex !== email.lastIndexOf("@") ||
    atIndex > 64
  ) {
    return "Enter a valid email address.";
  }
  const localPart = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  const labels = domain.split(".");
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
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 128) return "Password must be 128 characters or fewer.";
  if (!/[A-Z]/.test(password)) return "Password must contain an uppercase letter.";
  if (!/[a-z]/.test(password)) return "Password must contain a lowercase letter.";
  if (!/\d/.test(password)) return "Password must contain a number.";
  if (!/[^A-Za-z0-9\s]/.test(password)) return "Password must contain a special character.";
  return "";
};
