
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState(
    "Verifying your password recovery link..."
  );
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    async function verifyRecoveryLink() {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const tokenHash = url.searchParams.get("token_hash");

      let error = null;

      if (code) {
        const result = await supabase.auth.exchangeCodeForSession(code);
        error = result.error;
      } else if (tokenHash) {
        const result = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: "recovery",
        });
        error = result.error;
      } else {
        const hashParams = new URLSearchParams(
          url.hash.substring(1)
        );

        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");

        if (accessToken && refreshToken) {
          const result = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          error = result.error;
        } else {
          const result = await supabase.auth.getSession();

          if (!result.data.session) {
            error = result.error || new Error(
              "Your recovery link is invalid or expired. Please request a new one."
            );
          }
        }
      }

      if (error) {
        setIsError(true);
        setMessage(error.message);
        setVerified(false);
      } else {
        setVerified(true);
        setMessage("Recovery link verified. You can now create a new password.");
      }

      setVerifying(false);
    }

    verifyRecoveryLink();
  }, []);

  async function handleReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setMessage("");
    setIsError(false);

    if (password.length < 8) {
      setIsError(true);
      setMessage("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setIsError(true);
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (error) {
      setIsError(true);
      setMessage(error.message);
      return;
    }

    setMessage("Your password has been changed successfully.");

    await supabase.auth.signOut();

    setTimeout(() => {
      router.replace("/login");
    }, 2000);
  }

  return (
    <main className="min-h-screen bg-gray-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-green-900">
            NISGS ART
          </h1>

          <p className="text-gray-700 font-medium mt-2">
            Reset Your Password
          </p>

          <p className="text-gray-600 text-sm mt-1">
            Create a new password for your account.
          </p>
        </div>

        {verifying ? (
          <p className="text-center text-gray-700">
            {message}
          </p>
        ) : verified ? (
          <form onSubmit={handleReset} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-gray-900 mb-2">
                New Password
              </label>

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white"
                placeholder="Enter new password"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-900 mb-2">
                Confirm New Password
              </label>

              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white"
                placeholder="Confirm new password"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-green-800 hover:bg-green-900 text-white font-bold py-3 rounded-lg transition disabled:opacity-50"
            >
              {loading ? "Updating Password..." : "Change Password"}
            </button>
          </form>
        ) : null}

        {message && (
          <p
            className={`mt-5 text-center text-sm font-medium ${
              isError ? "text-red-700" : "text-green-800"
            }`}
          >
            {message}
          </p>
        )}

        {!verified && !verifying && (
          <p className="text-center text-sm mt-5">
            <a
              href="/login"
              className="text-green-800 font-bold hover:underline"
            >
              Return to Login
            </a>
          </p>
        )}
      </div>
    </main>
  );
}
