import React from "react";
import { phoneCountries } from "../utils/validation";

const focusClasses = {
  blue: "focus:ring-blue-500",
  green: "focus:ring-green-500"
};

const InternationalPhoneFields = ({
  country,
  phone,
  onCountryChange,
  onPhoneChange,
  theme = "blue"
}) => (
  <>
    <label className="block text-sm font-medium text-gray-700">
      Country / Calling Code
      <select
        required
        autoComplete="country"
        value={country}
        onChange={(event) => onCountryChange(event.target.value)}
        className={`mt-1 w-full rounded-lg border border-gray-300 bg-white px-4 py-2 focus:outline-none focus:ring-2 ${focusClasses[theme]}`}
      >
        <option value="">Select your country</option>
        {phoneCountries.map(({ country: countryCode, name, callingCode }) => (
          <option key={countryCode} value={countryCode}>
            {name} (+{callingCode})
          </option>
        ))}
      </select>
    </label>
    <label className="block text-sm font-medium text-gray-700">
      Phone Number
      <input
        type="tel"
        required
        maxLength={25}
        autoComplete="tel-national"
        inputMode="tel"
        value={phone}
        onChange={(event) => onPhoneChange(event.target.value)}
        className={`mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 ${focusClasses[theme]}`}
        placeholder="Enter your phone number"
      />
    </label>
  </>
);

export default InternationalPhoneFields;
