import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { reload, signOut, verifyBeforeUpdateEmail } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import { auth } from "../firebase";
import { API_URL } from "../utils/apiUrl";
import {
  normalizePhone,
  validateEmail,
  validateName,
  validatePhone
} from "../utils/validation";

const ProfilePage = ({ accountType = "farmer" }) => {
  const navigate = useNavigate();
  const accountLabel = accountType === "buyer" ? "Buyer" : "Farmer";
  const profileUrl = useCallback((user) => accountType === "buyer"
    ? `${API_URL}/api/buyer/me`
    : `${API_URL}/api/farmer/${encodeURIComponent(user.uid)}`, [accountType]);
  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState({ name: "", phone: "", email: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const user = auth.currentUser;
        if (!user?.emailVerified) {
          throw new Error(`Sign in with a verified ${accountLabel.toLowerCase()} account to view this profile.`);
        }

        await reload(user);
        const token = await user.getIdToken(true);
        const headers = { Authorization: `Bearer ${token}` };
        let response = await axios.get(profileUrl(user), { headers });
        let farmer = response.data;

        const firebaseEmailChanged = user.email &&
          user.email.trim().toLowerCase() !== farmer.email?.trim().toLowerCase();
        if (firebaseEmailChanged) {
          response = await axios.put(
            profileUrl(user),
            { name: farmer.name, phone: farmer.phone },
            { headers: { Authorization: `Bearer ${await user.getIdToken(true)}` } }
          );
          farmer = response.data;
        }

        if (!active) return;
        setProfile(farmer);
        setFormData({
          name: farmer.name || "",
          phone: farmer.phone || "",
          email: farmer.email || ""
        });
        setPendingEmail("");
        if (firebaseEmailChanged) {
          setMessage(
            `Your verified email has been updated in Firebase and synced to your ${accountLabel.toLowerCase()} profile. The previous email is no longer linked to this account.`
          );
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError.response?.data?.message ||
              loadError.message ||
              `Unable to load your ${accountLabel.toLowerCase()} profile.`
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, [accountLabel, profileUrl]);

  const handleChange = (event) => {
    setFormData((previous) => ({
      ...previous,
      [event.target.name]: event.target.value
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    const validationError =
      validateName(formData.name) ||
      validatePhone(formData.phone) ||
      validateEmail(formData.email);
    if (validationError) {
      setSaving(false);
      setError(validationError);
      return;
    }

    const user = auth.currentUser;
    if (!user || !profile) {
      setSaving(false);
      setError(`Your signed-in ${accountLabel.toLowerCase()} profile could not be found.`);
      return;
    }

    const newEmail = formData.email.trim();
    const emailChanged = newEmail.toLowerCase() !== profile.email.toLowerCase();
    let verificationSent = false;

    try {
      if (emailChanged) {
        await verifyBeforeUpdateEmail(user, newEmail, {
          url: `${window.location.origin}/profile`
        });
        verificationSent = true;
        setPendingEmail(newEmail);
      }

      const token = await user.getIdToken(true);
      const response = await axios.put(
        profileUrl(user),
        {
          name: formData.name.trim(),
          phone: normalizePhone(formData.phone)
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setProfile(response.data);
      setFormData({
        name: response.data.name || "",
        phone: response.data.phone || "",
        email: response.data.email || ""
      });
      setEditing(false);
      setMessage(
        verificationSent
          ? `Profile saved. Verify the link sent to ${newEmail} to finish changing your email address.`
          : "Your profile has been updated."
      );
    } catch (saveError) {
      const details =
        saveError.response?.data?.message ||
        (saveError.response?.status === 404
          ? `The ${accountLabel.toLowerCase()} profile update route was not found. Restart the backend server and try again.`
          : "") ||
        saveError.message ||
        "Please try again.";
      setError(
        verificationSent
          ? `A verification email was sent, but the other profile changes could not be saved: ${details}`
          : details
      );
    } finally {
      setSaving(false);
    }
  };

  const cancelEditing = () => {
    setFormData({
      name: profile.name || "",
      phone: profile.phone || "",
      email: profile.email || ""
    });
    setEditing(false);
    setError("");
    setMessage("");
  };

  const handleDeleteAccount = async (event) => {
    event.preventDefault();
    if (deleteConfirmation !== "Delete") return;

    const user = auth.currentUser;
    if (!user) {
      setDeleteError("Your sign-in session has expired. Sign in again before deleting your account.");
      return;
    }

    setDeletingAccount(true);
    setDeleteError("");
    try {
      const token = await user.getIdToken(true);
      await axios.delete(`${API_URL}/api/account/me`, {
        data: { confirmation: deleteConfirmation },
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch (deleteError) {
      setDeleteError(
        deleteError.response?.data?.message ||
          deleteError.message ||
          "Unable to delete your account. Please try again."
      );
      setDeletingAccount(false);
      return;
    }

    try {
      await signOut(auth);
    } catch (signOutError) {
      console.error("Account was deleted, but local sign-out failed:", signOutError);
      setDeleteError("Your account was deleted, but this browser could not clear your session. Refresh the page.");
      setDeletingAccount(false);
      return;
    }

    navigate("/", { replace: true });
  };

  const closeDeleteDialog = () => {
    if (deletingAccount) return;
    setShowDeleteDialog(false);
    setDeleteConfirmation("");
    setDeleteError("");
  };

  const checkEmailUpdate = async () => {
    const user = auth.currentUser;
    if (!user || !profile || !pendingEmail) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await reload(user);
      if (
        !user.emailVerified ||
        user.email?.trim().toLowerCase() !== pendingEmail.trim().toLowerCase()
      ) {
        setError(
          `Firebase has not completed this email change yet. Verify the link sent to ${pendingEmail}; your previous email remains linked until then.`
        );
        return;
      }

      const token = await user.getIdToken(true);
      const response = await axios.put(
        profileUrl(user),
        { name: profile.name, phone: profile.phone },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setProfile(response.data);
      setFormData({
        name: response.data.name || "",
        phone: response.data.phone || "",
        email: response.data.email || ""
      });
      setPendingEmail("");
      setMessage(
        `Your email has been updated in Firebase and synced to your ${accountLabel.toLowerCase()} profile. The previous email is no longer linked to this account.`
      );
    } catch (checkError) {
      setError(
        checkError.response?.data?.message ||
          checkError.message ||
          "Unable to check the email update. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-green-50 p-8 text-center text-green-900">
        Loading your profile...
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="min-h-screen bg-green-50 p-8">
        <p className="mx-auto max-w-2xl rounded-lg bg-white p-5 text-red-700" role="alert">
          {error || `${accountLabel} profile not found.`}
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-green-50 p-6 sm:p-10">
      <section className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-md">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold text-green-900">My {accountLabel} Profile</h1>
          {!editing && (
            <button
              type="button"
              onClick={() => {
                setError("");
                setMessage("");
                setEditing(true);
              }}
              className="rounded-lg bg-green-700 px-4 py-2 text-white hover:bg-green-800"
            >
              Edit Profile
            </button>
          )}
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label htmlFor="farmer-name" className="mb-1 block font-medium text-gray-700">
                Full Name
              </label>
              <input
                id="farmer-name"
                name="name"
                type="text"
                required
                value={formData.name}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div>
              <label htmlFor="farmer-phone" className="mb-1 block font-medium text-gray-700">
                Phone Number
              </label>
              <input
                id="farmer-phone"
                name="phone"
                type="tel"
                required
                value={formData.phone}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div>
              <label htmlFor="farmer-email" className="mb-1 block font-medium text-gray-700">
                Email
              </label>
              <input
                id="farmer-email"
                name="email"
                type="email"
                required
                value={formData.email}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              <p className="mt-1 text-sm text-gray-500">
                Firebase keeps your current email until you open the verification
                link sent to the new address. Completing that link releases your
                previous email from this account.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-green-700 px-5 py-2 text-white hover:bg-green-800 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                disabled={saving}
                className="rounded-lg border border-gray-300 px-5 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <dl className="space-y-5 text-gray-700">
            <div>
              <dt className="font-semibold text-green-900">Full Name</dt>
              <dd>{profile.name}</dd>
            </div>
            <div>
              <dt className="font-semibold text-green-900">Email</dt>
              <dd>{profile.email}</dd>
            </div>
            <div>
              <dt className="font-semibold text-green-900">Phone Number</dt>
              <dd>{profile.phone}</dd>
            </div>
            <div>
              <dt className="font-semibold text-green-900">Email Status</dt>
              <dd>{auth.currentUser?.emailVerified ? "Verified" : "Not verified"}</dd>
            </div>
          </dl>
        )}

        {pendingEmail && (
          <div className="mt-5 space-y-2">
            <p className="text-sm text-amber-800" role="status">
              Email change pending verification for {pendingEmail}. Your
              previous email is still connected until you complete verification.
            </p>
            <button
              type="button"
              onClick={checkEmailUpdate}
              disabled={saving}
              className="rounded-lg border border-green-700 px-4 py-2 text-sm font-medium text-green-800 hover:bg-green-50 disabled:opacity-60"
            >
              {saving ? "Checking..." : "I've verified my new email"}
            </button>
          </div>
        )}
        {message && (
          <p className="mt-5 text-sm text-green-800" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="mt-5 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        <div className="mt-8 border-t border-red-100 pt-6">
          <h2 className="text-lg font-semibold text-red-800">Delete account</h2>
          <p className="mt-1 text-sm text-gray-600">
            Permanently delete your Firebase account, {accountLabel.toLowerCase()} profile,
            and associated farmer product listings.
          </p>
          <button
            type="button"
            onClick={() => {
              setDeleteError("");
              setDeleteConfirmation("");
              setShowDeleteDialog(true);
            }}
            className="mt-4 rounded-lg border border-red-700 px-4 py-2 font-semibold text-red-700 hover:bg-red-50"
          >
            Delete Account
          </button>
        </div>
      </section>

      {showDeleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            aria-describedby="delete-account-description"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2 id="delete-account-title" className="text-xl font-bold text-red-800">
              Confirm account deletion
            </h2>
            <p id="delete-account-description" className="mt-3 text-sm text-gray-700">
              This permanently deletes your Firebase account, MongoDB profile, and
              associated farmer product listings. This cannot be undone.
              Type <strong>Delete</strong> to continue.
            </p>
            <form onSubmit={handleDeleteAccount} className="mt-5 space-y-4">
              <label htmlFor="delete-account-confirmation" className="block text-sm font-medium text-gray-700">
                Type Delete to confirm
                <input
                  id="delete-account-confirmation"
                  type="text"
                  autoComplete="off"
                  autoFocus
                  value={deleteConfirmation}
                  onChange={(event) => setDeleteConfirmation(event.target.value)}
                  disabled={deletingAccount}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:bg-gray-100"
                />
              </label>
              {deleteError && (
                <p className="text-sm text-red-700" role="alert">{deleteError}</p>
              )}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeDeleteDialog}
                  disabled={deletingAccount}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount || deleteConfirmation !== "Delete"}
                  className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {deletingAccount ? "Deleting..." : "Delete Account"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};

export default ProfilePage;
