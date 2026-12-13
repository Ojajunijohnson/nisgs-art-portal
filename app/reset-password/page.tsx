
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import AuthLayout from "@/components/AuthLayout";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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
    <AuthLayout
      title="Choose a new password"
      subtitle="Use at least 8 characters."
      footer={
        !verified && !verifying ? (
          <Link href="/login" className="font-bold text-brand-ink hover:underline">
            Back to sign in
          </Link>
        ) : undefined
      }
    >
      {verifying ? (
        <p className="text-sm text-muted">{message}</p>
      ) : verified ? (
        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <label htmlFor="password" className="field-label">New password</label>
            <div className="relative">
              <input id="password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} className="input pr-16" placeholder="New password" />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-muted hover:bg-surface-2"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="confirm" className="field-label">Confirm new password</label>
            <div className="relative">
              <input id="confirm" type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} className="input pr-16" placeholder="Type it again" />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                aria-pressed={showConfirmPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-muted hover:bg-surface-2"
              >
                {showConfirmPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary btn-block">
            {loading ? "Saving..." : "Save new password"}
          </button>
        </form>
      ) : null}

      {message && !verifying && (
        <p role="status" className={`notice mt-4 ${isError ? "notice-error" : "notice-success"}`}>
          {message}
        </p>
      )}
    </AuthLayout>
  );
}
