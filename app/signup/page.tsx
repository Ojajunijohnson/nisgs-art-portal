
"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import AuthLayout from "@/components/AuthLayout";
import { friendlyAuthError } from "@/lib/authErrors";
import ResendConfirmation from "@/components/ResendConfirmation";

export default function SignupPage() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    matric_number: "",
    department: "Surveying and Geo-informatics",
    academic_level: "",
    email: "",
    password: "",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const email = form.email.trim();
      const { data, error } = await supabase.auth.signUp({
        email,
        password: form.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: form.full_name,
            matric_number: form.matric_number,
            department: form.department,
            academic_level: form.academic_level,
          },
        },
      });

      if (error) {
        setIsError(true);
        setMessage(friendlyAuthError(error));
        return;
      }

      // Supabase answers a sign-up for an already confirmed email with a user that has
      // no identities, and sends nothing, so say so instead of claiming success.
      if (data.user && data.user.identities?.length === 0) {
        setIsError(true);
        setMessage(friendlyAuthError({ code: "user_already_exists" }));
        return;
      }

      setSentTo(email);
    } catch {
      setIsError(true);
      setMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

if (sentTo) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle="One more step to finish creating your account."
        footer={
          <Link href="/login" className="font-bold text-brand-ink hover:underline">
            Go to sign in
          </Link>
        }
      >
        <p className="text-sm text-fg">
          We sent a confirmation link to <strong className="break-all">{sentTo}</strong>. Open it to
          confirm your account, then sign in.
        </p>
        <p className="mt-2 text-sm text-muted">
          It can take a minute to arrive. Don&apos;t sign up again: each new email cancels the link in
          the previous one.
        </p>
        <ResendConfirmation initialEmail={sentTo} startCooldown />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="For UNILAG Surveying and Geo-informatics students. An admin verifies new accounts."
      footer={
        <>
          <p>
            Already registered?{" "}
            <Link href="/login" className="font-bold text-brand-ink hover:underline">
              Sign in
            </Link>
          </p>
          <p className="mt-3 text-xs">
            See our{" "}
            <Link href="/privacy" className="font-semibold underline">
              Privacy Policy
            </Link>{" "}
            for how we use your information.
          </p>
        </>
      }
    >
      <form onSubmit={handleSignup} className="space-y-4">
        <div>
          <label htmlFor="full_name" className="field-label">Full name</label>
          <input id="full_name" name="full_name" autoComplete="name" value={form.full_name} onChange={handleChange} required className="input" placeholder="As on your school records" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="matric_number" className="field-label">Matric number</label>
            <input id="matric_number" name="matric_number" inputMode="numeric" value={form.matric_number} onChange={handleChange} required className="input" placeholder="e.g. 210401001" />
          </div>
          <div>
            <label htmlFor="academic_level" className="field-label">Level</label>
            <select id="academic_level" name="academic_level" value={form.academic_level} onChange={handleChange} required className="input">
              <option value="">Select level</option>
              <option value="100 Level">100 Level</option>
              <option value="200 Level">200 Level</option>
              <option value="300 Level">300 Level</option>
              <option value="400 Level">400 Level</option>
              <option value="500 Level">500 Level</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="department" className="field-label">Department</label>
          <input id="department" value={form.department} readOnly className="input bg-surface-2 text-muted" />
        </div>

        <div>
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={handleChange} required className="input" placeholder="you@example.com" />
        </div>

        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <div className="relative">
            <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={handleChange} required minLength={8} className="input pr-16" placeholder="At least 8 characters" />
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

        <button type="submit" disabled={loading} className="btn btn-primary btn-block">
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      {message && (
        <p role="status" className={`notice mt-4 ${isError ? "notice-error" : "notice-success"}`}>
          {message}
        </p>
      )}
    </AuthLayout>
  );
}
