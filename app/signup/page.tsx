
"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { friendlyAuthError } from "@/lib/authErrors";
import ResendConfirmation from "@/components/ResendConfirmation";

export default function SignupPage() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [sentTo, setSentTo] = useState("");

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

  return (
    <main className="min-h-screen bg-gray-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-green-900">NISGS ART</h1>
          <p className="text-gray-700 mt-2 font-medium">Student Registration</p>
          <p className="text-gray-600 text-sm mt-1">
            UNILAG Surveying and Geo-informatics
          </p>
        </div>

        {sentTo ? (
          <div className="text-center">
            <h2 className="text-xl font-bold text-green-900">Check your email</h2>
            <p className="mt-3 text-sm text-gray-700">
              We sent a confirmation link to <strong className="text-gray-900">{sentTo}</strong>.
              Open it to confirm your account, then sign in.
            </p>
            <p className="mt-2 text-sm text-gray-700">
              It can take a minute to arrive. Don&apos;t sign up again: each new email cancels the
              link in the previous one.
            </p>
            <ResendConfirmation initialEmail={sentTo} startCooldown />
            <Link
              href="/login"
              className="mt-6 inline-block text-sm font-bold text-green-800 hover:underline"
            >
              Go to Sign in
            </Link>
          </div>
        ) : (
        <form onSubmit={handleSignup} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              Full Name
            </label>
            <input
              name="full_name"
              value={form.full_name}
              onChange={handleChange}
              required
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white"
              placeholder="Enter your full name"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              Matric Number
            </label>
            <input
              name="matric_number"
              value={form.matric_number}
              onChange={handleChange}
              required
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white"
              placeholder="Enter your matric number"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              Department
            </label>
            <input
              value={form.department}
              readOnly
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-gray-100"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              Academic Level
            </label>
            <select
              name="academic_level"
              value={form.academic_level}
              onChange={handleChange}
              required
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white"
            >
              <option value="">Select your level</option>
              <option value="100 Level">100 Level</option>
              <option value="200 Level">200 Level</option>
              <option value="300 Level">300 Level</option>
              <option value="400 Level">400 Level</option>
              <option value="500 Level">500 Level</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              Email Address
            </label>
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              required
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white"
              placeholder="Enter your email address"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-2">
              Password
            </label>
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              required
              minLength={8}
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white"
              placeholder="At least 8 characters"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-800 hover:bg-green-900 text-white font-bold py-3 rounded-lg transition disabled:opacity-50"
          >
            {loading ? "Creating Account..." : "Create Student Account"}
          </button>
        </form>
        )}

        {message && (
          <p
            className={`mt-5 text-center text-sm font-medium ${
              isError ? "text-red-700" : "text-green-800"
            }`}
          >
            {message}
          </p>
        )}

        <p className="text-center text-sm text-gray-700 mt-6">
          Already registered?{" "}
          <Link href="/login" className="text-green-800 font-bold hover:underline">
            Sign in
          </Link>
        </p>

        <p className="text-center text-xs text-gray-500 mt-4">
          See our{" "}
          <Link href="/privacy" className="text-green-800 font-semibold hover:underline">
            Privacy Policy
          </Link>{" "}
          for how we use your information.
        </p>
      </div>
    </main>
  );
}
