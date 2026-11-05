
"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function SignupPage() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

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

    const { error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          full_name: form.full_name,
          matric_number: form.matric_number,
          department: form.department,
          academic_level: form.academic_level,
        },
      },
    });

    setLoading(false);

    if (error) {
      setIsError(true);
      setMessage(error.message);
      return;
    }

    setMessage(
      "Registration successful! Please check your email to confirm your account. Your access will remain pending until an administrator verifies your details."
    );
  };

  return (
    <main className="min-h-screen bg-gray-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl p-8">

        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-green-900">
            NISGS ART
          </h1>
          <p className="text-gray-700 mt-2 font-medium">
            Student Registration
          </p>
          <p className="text-gray-600 text-sm mt-1">
            UNILAG Surveying and Geo-informatics
          </p>
        </div>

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
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-700"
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
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-700"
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
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-green-700"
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
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-700"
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
              className="w-full border border-gray-400 rounded-lg p-3 text-gray-900 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-700"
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

        {message && (
          <p className={`mt-5 text-center text-sm font-medium ${
            isError ? "text-red-700" : "text-green-800"
          }`}>
            {message}
          </p>
        )}

        <p className="text-center text-sm text-gray-700 mt-6">
          Already registered?{" "}
          <Link href="/login" className="text-green-800 font-bold hover:underline">
            Sign in
          </Link>
        </p>

      </div>
    </main>
  );
}
