import React, { useState, useEffect } from "react";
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

const FarmerRegister = () => {
  const [formData, setFormData] = useState({
    fullName: "",
    country: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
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

  const handleChange = (e) => {
    setExistingAccount(false);
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleRegister = async (e) => {
    e.preventDefault();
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
      setMessage(`❌ ${validationError}`);
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setIsError(true);
      setMessage("❌ Passwords do not match.");
      return;
    }

    setLoading(true);
    let firebaseUser = null;

    try {
      // 1. Create Firebase account (for login)
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        formData.password
      );
      firebaseUser = userCredential.user;
      const idToken = await firebaseUser.getIdToken(true);

      // 2. Send verification email
      await sendEmailVerification(firebaseUser);

      // 3. Save farmer profile to MongoDB
      await axios.post(`${API_URL}/api/farmer`, {
        uid: firebaseUser.uid,
        name: formData.fullName.trim(),
        phone,
        email,
      }, {
        headers: { Authorization: `Bearer ${idToken}` },
      });

      setMessage("✅ Registered! Verification email sent. Please check your inbox.");
      setFormVisible(false);
      setFormData({
        fullName: "",
        country: "",
        phone: "",
        email: "",
        password: "",
        confirmPassword: "",
      });
      setRegisteredUser(firebaseUser);
      setEmailVerified(false);
      setResendCooldown(60);
    } catch (error) {
      console.error("Registration error:", error.response?.data || error);
      const accountAlreadyExists =
        error.code === "auth/email-already-in-use" ||
        error.response?.status === 409;

      // If MongoDB save failed, remove the Firebase account so you can retry
      if (firebaseUser) {
        try {
          await firebaseUser.delete();
        } catch (cleanupError) {
          console.error("Could not remove the incomplete Firebase account:", cleanupError);
        }
      }

      setIsError(true);
      if (accountAlreadyExists) {
        setExistingAccount(true);
        setMessage(
          "A farmer account with this email already exists. Please sign in instead."
        );
      } else if (error.code === "ERR_NETWORK") {
        setMessage("❌ Cannot reach the server. Is the backend running on port 5000?");
      } else {
        setMessage(`❌ ${error.response?.data?.message || error.message}`);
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
    "w-full border border-gray-300 px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500";

  return (
    <div className="flex flex-col min-h-screen bg-green-50">
      <div className="flex-grow flex items-center justify-center">
        <div className="bg-white shadow-md rounded-2xl p-8 w-full max-w-md">
          <h2 className="text-2xl font-bold mb-6 text-center text-green-800">
            Register as a Farmer 👨‍🌾
          </h2>

          {formVisible && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  name="fullName"
                  required
                  minLength="2"
                  maxLength="100"
                  value={formData.fullName}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Enter your name"
                />
              </div>

              <InternationalPhoneFields
                country={formData.country}
                phone={formData.phone}
                onCountryChange={(country) =>
                  setFormData((previous) => ({ ...previous, country, phone: "" }))
                }
                onPhoneChange={(phone) =>
                  setFormData((previous) => ({ ...previous, phone }))
                }
                theme="green"
              />

              <div>
                <label className="block text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  name="email"
                  required
                  maxLength="254"
                  value={formData.email}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Enter your email"
                />
              </div>

              <div>
                <label className="block text-gray-700 mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    required
                    maxLength="128"
                    minLength="8"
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
                    className="absolute inset-y-0 right-3 text-sm font-medium text-green-700 hover:underline"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  Use 8 or more characters with uppercase, lowercase, a number,
                  and a special character.
                </p>
              </div>

              <div>
                <label className="block text-gray-700 mb-1">Confirm Password</label>
                <input
                  type="password"
                  name="confirmPassword"
                  required
                  maxLength="128"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Confirm your password"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition disabled:opacity-60"
              >
                {loading ? "Registering..." : "Register"}
              </button>
            </form>
          )}

          {message && (
            <div className="mt-4 text-center">
              <p className={`text-sm ${isError ? "text-red-600" : "text-green-700"}`}>
                {message}
              </p>
              {existingAccount && (
                <button
                  type="button"
                  onClick={() => navigate("/login/farmer")}
                  className="mt-2 font-semibold text-green-800 hover:underline"
                >
                  Go to Farmer Login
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
                  className="font-semibold text-green-800 hover:underline disabled:opacity-60"
                >
                  {resendLoading ? "Checking verification..." : "Resend verification email"}
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate("/login/farmer")}
                className="block w-full text-sm font-semibold text-green-800 hover:underline"
              >
                Go to Farmer Login
              </button>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};

export default FarmerRegister;