import React, { useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification
} from "firebase/auth";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { auth } from "../firebase";
import { API_URL } from "../utils/apiUrl";
import InternationalPhoneFields from "../components/InternationalPhoneFields";
import {
  getInternationalPhone,
  validateEmail,
  validateName,
  validatePassword,
  validateInternationalPhone
} from "../utils/validation";

const BuyerRegister = () => {
  const [formData, setFormData] = useState({
    fullName: "",
    country: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    genuineBuyerConfirmed: false
  });
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registeredUser, setRegisteredUser] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [formVisible, setFormVisible] = useState(true);
  const [existingAccount, setExistingAccount] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleChange = (event) => {
    setExistingAccount(false);
    setFormData((previous) => ({
      ...previous,
      [event.target.name]: event.target.type === "checkbox"
        ? event.target.checked
        : event.target.value
    }));
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setMessage("");
    setIsError(false);
    setExistingAccount(false);
    const email = formData.email.trim().toLowerCase();
    const phone = getInternationalPhone(formData.phone, formData.country);
    const validationError =
      validateName(formData.fullName) ||
      validateInternationalPhone(formData.phone, formData.country) ||
      validateEmail(email) ||
      validatePassword(formData.password);
    if (validationError) {
      setIsError(true);
      setMessage(validationError);
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setIsError(true);
      setMessage("Passwords do not match.");
      return;
    }
    if (!formData.genuineBuyerConfirmed) {
      setIsError(true);
      setMessage("Confirm the genuine buyer declaration before registering.");
      return;
    }

    setLoading(true);
    let firebaseUser = null;
    let cleanupFailed = false;
    let buyerProfileRequestStarted = false;

    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        email,
        formData.password
      );
      firebaseUser = credential.user;
      await sendEmailVerification(firebaseUser);

      const idToken = await firebaseUser.getIdToken(true);
      buyerProfileRequestStarted = true;
      await axios.post(
        `${API_URL}/api/buyer`,
        {
          uid: firebaseUser.uid,
          name: formData.fullName.trim(),
          phone,
          email: firebaseUser.email,
          genuineBuyerConfirmed: true
        },
        { headers: { Authorization: `Bearer ${idToken}` } }
      );

      setMessage("Registered successfully. Please verify your email using the link we sent.");
      setFormVisible(false);
      setFormData({
        fullName: "",
        country: "",
        phone: "",
        email: "",
        password: "",
        confirmPassword: "",
        genuineBuyerConfirmed: false
      });
      setRegisteredUser(firebaseUser);
      setEmailVerified(false);
      setResendCooldown(60);
    } catch (error) {
      console.error("Buyer registration error:", error.response?.data || error);
      if (firebaseUser && !buyerProfileRequestStarted) {
        try {
          await firebaseUser.delete();
        } catch (cleanupError) {
          cleanupFailed = true;
          console.error("Could not remove the incomplete Firebase account:", cleanupError);
        }
      }

      setIsError(true);
      if (buyerProfileRequestStarted && error.response?.status === 409) {
        setMessage(
          "A Buyer profile already exists for this email. Your Firebase account was created. Verify your email, then sign in to reconnect your profile."
        );
      } else if (error.code === "auth/email-already-in-use") {
        setExistingAccount(true);
        setMessage(
          "This email is already linked to a Firebase account. If this is your previous Farmer email, it remains reserved until you verify the new-email link from your Farmer profile. Farmer and Buyer registrations are separate."
        );
      } else if (error.response?.status === 404) {
        setMessage(
          "The Buyer registration API returned 404. Restart the backend so it loads /api/buyer, then try again."
        );
      } else if (error.code === "ERR_NETWORK") {
        setMessage("Cannot reach the server. Check that the backend is running on port 5000.");
      } else {
        setMessage(error.response?.data?.message || error.message || "Unable to register. Please try again.");
      }
      if (cleanupFailed) {
        setMessage((previous) => (
          `${previous} The incomplete Firebase account could not be removed; contact support before retrying with this email.`
        ));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!registeredUser || resendCooldown !== 0 || resendLoading) return;

    setResendLoading(true);
    setIsError(false);
    try {
      await reload(registeredUser);
      if (registeredUser.emailVerified) {
        setEmailVerified(true);
        setResendCooldown(null);
        setMessage("Your email is verified. You can sign in.");
        return;
      }

      await sendEmailVerification(registeredUser);
      setMessage("A new verification email has been sent. Please check your inbox and spam folder.");
      setResendCooldown(60);
    } catch (error) {
      setIsError(true);
      setMessage(error.message || "Unable to resend the verification email. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  useEffect(() => {
    if (resendCooldown === null || resendCooldown <= 0) return undefined;

    const timer = setTimeout(() => {
      setResendCooldown((remaining) => remaining === null ? null : remaining - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-blue-50 p-6">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-bold text-blue-900">
          Register as a Buyer
        </h1>
        {formVisible && (
          <form onSubmit={handleRegister} className="space-y-4">
            <label className="block text-sm font-medium text-gray-700">
              Full Name
              <input
                type="text"
                name="fullName"
                required
                minLength="2"
                maxLength="100"
                autoComplete="name"
                value={formData.fullName}
                onChange={handleChange}
                className={`${inputClass} mt-1`}
                placeholder="Enter your name"
              />
            </label>
            <InternationalPhoneFields
              country={formData.country}
              phone={formData.phone}
              onCountryChange={(country) =>
                setFormData((previous) => ({ ...previous, country, phone: "" }))
              }
              onPhoneChange={(phone) =>
                setFormData((previous) => ({ ...previous, phone }))
              }
            />
            <label className="block text-sm font-medium text-gray-700">
              Email
              <input
                type="email"
                name="email"
                required
                maxLength="254"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                className={`${inputClass} mt-1`}
                placeholder="Enter your email"
              />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              Password
              <div className="relative mt-1">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  required
                  minLength="8"
                  maxLength="128"
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={handleChange}
                  className={`${inputClass} pr-16`}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-3 text-sm font-medium text-blue-800 hover:underline"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Use 8 or more characters with uppercase, lowercase, a number,
                and a special character.
              </p>
            </label>
            <label className="block text-sm font-medium text-gray-700">
              Confirm Password
              <input
                type="password"
                name="confirmPassword"
                required
                minLength="8"
                maxLength="128"
                autoComplete="new-password"
                value={formData.confirmPassword}
                onChange={handleChange}
                className={`${inputClass} mt-1`}
                placeholder="Confirm your password"
              />
            </label>
            <label className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-gray-800">
              <input
                type="checkbox"
                name="genuineBuyerConfirmed"
                required
                checked={formData.genuineBuyerConfirmed}
                onChange={handleChange}
                className="mt-1 h-4 w-4 accent-blue-700"
              />
              <span>
                I confirm that I am a genuine buyer and that the information I
                provide is accurate. I understand that false or misleading
                information may make me legally liable under applicable law.
              </span>
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-700 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {loading ? "Registering..." : "Register"}
            </button>
          </form>
        )}

        {message && (
          <div className="mt-4 text-center">
            <p className={`text-sm ${isError ? "text-red-700" : "text-green-700"}`} role={isError ? "alert" : "status"}>
              {message}
            </p>
            {existingAccount && (
              <button
                type="button"
                onClick={() => navigate("/login/buyer")}
                className="mt-2 font-semibold text-blue-800 hover:underline"
              >
                Go to Buyer Login
              </button>
            )}
          </div>
        )}
        {!formVisible && (
          <div className="mt-4 space-y-2 text-center">
            {emailVerified ? (
              <p className="text-sm text-green-700" role="status">
                Email verified. You can sign in.
              </p>
            ) : resendCooldown > 0 ? (
              <p className="text-sm text-gray-600" role="status">
                You can request another verification email in {resendCooldown} second{resendCooldown !== 1 ? "s" : ""}.
              </p>
            ) : (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resendLoading}
                className="font-semibold text-blue-800 hover:underline disabled:opacity-60"
              >
                {resendLoading ? "Checking verification..." : "Resend verification email"}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate("/login/buyer", { replace: true })}
              className="block w-full text-sm font-semibold text-blue-800 hover:underline"
            >
              Go to Buyer Login
            </button>
          </div>
        )}
        <p className="mt-4 text-center text-sm text-gray-600">
          Already registered?{" "}
          <button
            type="button"
            onClick={() => navigate("/login/buyer")}
            className="font-semibold text-blue-800 hover:underline"
          >
            Buyer Login
          </button>
        </p>
      </section>
    </main>
  );
};

export default BuyerRegister;
