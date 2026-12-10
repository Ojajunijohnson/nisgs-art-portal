
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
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
    <main className="min-h-screen bg-gray-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-green-900">
            NISGS ART
          </h1>

          <p className="text-gray-700 font-medium mt-2">
            Student Login
          </p>

          <p className="text-gray-600 text-sm mt-1">
            UNILAG Surveying and Geo-informatics
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              Email Address
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-700"
              placeholder="Enter your registered email"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-700"
              placeholder="Enter your password"
            />

            <div className="text-right mt-2">
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={resetLoading}
                className="text-sm text-green-800 font-semibold hover:underline disabled:opacity-50"
              >
                {resetLoading ? "Sending link..." : "Forgot Password?"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-800 hover:bg-green-900 text-white font-bold py-3 rounded-lg transition disabled:opacity-50"
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        {message && (
          <p
            className={`mt-5 text-center text-sm font-medium ${
              isError ? "text-red-700" : "text-green-800"
            }`}
          >
            {message}
          </p>
        )}

        {showResend ? (
          <ResendConfirmation initialEmail={email.trim()} />
        ) : (
          <p className="text-center text-sm text-gray-700 mt-5">
            Didn&apos;t get your confirmation email?{" "}
            <button
              type="button"
              onClick={() => setShowResend(true)}
              className="text-green-800 font-bold hover:underline"
            >
              Resend it
            </button>
          </p>
        )}

        <p className="text-center text-sm text-gray-700 mt-6">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-green-800 font-bold hover:underline"
          >
            Register here
          </Link>
        </p>
      </div>
    </main>
  );
}
