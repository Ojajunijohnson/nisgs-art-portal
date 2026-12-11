
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AuthLayout from "@/components/AuthLayout";
import { friendlyAuthError } from "@/lib/authErrors";
import ResendConfirmation from "@/components/ResendConfirmation";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setIsError(false);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      setIsError(true);
      setMessage(friendlyAuthError(error));
      if (error.code === "email_not_confirmed") setShowResend(true);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setIsError(true);
      setMessage("Unable to verify your account. Please try again.");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, verification_status")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      setIsError(true);
      setMessage(
        "Your student profile could not be found. Please contact the administrator."
      );
      await supabase.auth.signOut();
      return;
    }

    if (
      profile.verification_status !== "verified" &&
      profile.role !== "admin"
    ) {
      await supabase.auth.signOut();
      setIsError(true);
      setMessage(
        "Your registration is awaiting administrator verification. Please try again after approval."
      );
      return;
    }

    // Redirect administrators to the admin dashboard.
    // Redirect students to the public homepage.
    if (profile.role === "admin") {
      router.push("/admin");
    } else {
      router.push("/");
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setIsError(true);
      setMessage("Please enter your registered email address first.");
      return;
    }

    setResetLoading(true);
    setMessage("");
    setIsError(false);

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      }
    );

    setResetLoading(false);

    if (error) {
      setIsError(true);
      setMessage(friendlyAuthError(error));
      return;
    }

    setMessage(
      "If an account exists for this email, a password reset link will be sent. Please check your inbox."
    );
  };

return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to open your course materials."
      footer={
        <>
          New here?{" "}
          <Link href="/signup" className="font-bold text-brand-ink hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label htmlFor="email" className="field-label">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="input"
            placeholder="you@example.com"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="field-label">Password</label>
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={resetLoading}
              className="mb-1.5 text-sm font-semibold text-brand-ink hover:underline disabled:opacity-50"
            >
              {resetLoading ? "Sending link..." : "Forgot password?"}
            </button>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="input pr-16"
              placeholder="Your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-muted hover:bg-surface-2"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary btn-block">
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      {message && (
        <p role="status" className={`notice mt-4 ${isError ? "notice-error" : "notice-success"}`}>
          {message}
        </p>
      )}

      {showResend ? (
        <ResendConfirmation initialEmail={email.trim()} />
      ) : (
        <p className="mt-5 text-center text-sm text-muted">
          Didn&apos;t get your confirmation email?{" "}
          <button type="button" onClick={() => setShowResend(true)} className="font-bold text-brand-ink hover:underline">
            Resend it
          </button>
        </p>
      )}
    </AuthLayout>
  );
}
