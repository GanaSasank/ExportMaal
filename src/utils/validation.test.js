import {
  getInternationalPhone,
  phoneCountries,
  validateEmail,
  validateInternationalPhone,
  validatePassword
} from "./validation";

test("lists international calling codes and formats valid numbers as E.164", () => {
  expect(phoneCountries.length).toBeGreaterThan(200);
  expect(phoneCountries.some(({ country }) => country === "IN")).toBe(true);
  expect(phoneCountries.some(({ country }) => country === "US")).toBe(true);
  expect(validateInternationalPhone("9876543210", "IN")).toBe("");
  expect(getInternationalPhone("9876543210", "IN")).toBe("+919876543210");
  expect(validateInternationalPhone("123", "IN")).not.toBe("");
});

test("requires a selected country that matches an international phone number", () => {
  expect(validateInternationalPhone("9876543210", "")).toMatch(/select your country/i);
  expect(validateInternationalPhone("+14155552671", "IN")).toMatch(/valid phone number/i);
});

test("validates email structure and domain labels", () => {
  expect(validateEmail("buyer+test@example.com")).toBe("");
  expect(validateEmail("buyer..test@example.com")).not.toBe("");
  expect(validateEmail("buyer@example..com")).not.toBe("");
  expect(validateEmail("buyer@-example.com")).not.toBe("");
});

test("enforces the selected strong password policy", () => {
  expect(validatePassword("StrongPass1!")).toBe("");
  expect(validatePassword("short1!")).toMatch(/at least 8/i);
  expect(validatePassword("lowercase1!")).toMatch(/uppercase/i);
  expect(validatePassword("NoNumber!!")).toMatch(/number/i);
  expect(validatePassword("NoSpecial1")).toMatch(/special character/i);
});
