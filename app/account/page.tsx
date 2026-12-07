"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Profile = {
  full_name: string;
  matric_number: string;
  department: string;
  academic_level: string;
  role: string;
  verification_status: string;
};

const CONFIRM_WORD = "DELETE";

export default function AccountPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);

  const [showDelete, setShowDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setEmail(user.email ?? "");

      const { data } = await supabase
        .from("profiles")
        .select("full_name, matric_number, department, academic_level, role, verification_status")
        .eq("id", user.id)
        .maybeSingle();

      setProfile((data as Profile) ?? null);
      setLoading(false);
    };

    load();
  }, [router]);

  async function handleDelete() {
    setError("");
    setDeleting(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      router.replace("/login");
      return;
    }

    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.error || "Unable to delete your account.");
      }

      await supabase.auth.signOut();
      setDeleted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete your account.");
      setDeleting(false);
    }
  }

  if (deleted) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center px-6">
        <div className="bg-white rounded-xl shadow-sm p-8 max-w-md text-center">
          <h1 className="text-2xl font-bold text-green-950">Account deleted</h1>
          <p className="text-slate-600 mt-3">
            Your NISGS ART account and personal information have been deleted. Thank you
            for being part of the community.
          </p>
          <Link
            href="/"
            className="inline-block mt-6 bg-green-800 hover:bg-green-900 text-white font-semibold px-6 py-3 rounded-lg"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const isAdmin = profile?.role === "admin";

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-green-950 text-white px-6 py-10">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-bold">My Account</h1>
          <p className="text-green-200 mt-2">Your NISGS ART profile and settings.</p>
          <Link href="/" className="inline-block mt-5 text-white hover:underline">
            ← Back to Home
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        {loading ? (
          <p className="text-slate-600">Loading your account...</p>
        ) : (
          <>
            <section className="bg-white rounded-xl shadow-sm p-6 sm:p-8">
              <h2 className="text-xl font-bold text-green-950">Profile</h2>
              <dl className="mt-5 grid sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
                <div>
                  <dt className="text-slate-500">Full name</dt>
                  <dd className="font-semibold text-slate-900">{profile?.full_name || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="font-semibold text-slate-900 break-all">{email || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Matric number</dt>
                  <dd className="font-semibold text-slate-900">{profile?.matric_number || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Level</dt>
                  <dd className="font-semibold text-slate-900">
                    {profile?.academic_level ? `${profile.academic_level} Level` : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Department</dt>
                  <dd className="font-semibold text-slate-900">{profile?.department || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Status</dt>
                  <dd className="font-semibold text-slate-900 capitalize">
                    {profile?.verification_status || "—"}
                  </dd>
                </div>
              </dl>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/materials/my-uploads"
                  className="border border-green-900 text-green-900 px-5 py-2 rounded-lg font-semibold text-sm"
                >
                  My Uploads
                </Link>
                <Link
                  href="/privacy"
                  className="border border-slate-300 text-slate-700 px-5 py-2 rounded-lg font-semibold text-sm"
                >
                  Privacy Policy
                </Link>
              </div>
            </section>

            <section className="bg-white rounded-xl shadow-sm p-6 sm:p-8 border border-red-200">
              <h2 className="text-xl font-bold text-red-800">Delete account</h2>
              <p className="text-slate-600 mt-3 text-sm leading-relaxed">
                This permanently deletes your account, profile and any uploads that have not
                been approved. Approved materials stay available to other students but are no
                longer linked to you. This cannot be undone.
              </p>

              {isAdmin ? (
                <p className="mt-5 text-sm font-medium text-amber-800 bg-amber-50 rounded-lg p-4">
                  You are an administrator. Ask another administrator to remove your admin role
                  before deleting your account.
                </p>
              ) : !showDelete ? (
                <button
                  onClick={() => setShowDelete(true)}
                  className="mt-5 bg-red-700 hover:bg-red-800 text-white font-semibold px-5 py-2 rounded-lg text-sm"
                >
                  Delete my account
                </button>
              ) : (
                <div className="mt-5">
                  <label htmlFor="confirm" className="block text-sm font-semibold text-slate-800">
                    Type {CONFIRM_WORD} to confirm
                  </label>
                  <input
                    id="confirm"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    autoComplete="off"
                    className="mt-2 w-full sm:w-64 border border-gray-400 rounded-lg p-3 text-gray-900 bg-white"
                  />
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      onClick={handleDelete}
                      disabled={confirmText.trim() !== CONFIRM_WORD || deleting}
                      className="bg-red-700 hover:bg-red-800 text-white font-semibold px-5 py-2 rounded-lg text-sm disabled:opacity-50"
                    >
                      {deleting ? "Deleting..." : "Permanently delete account"}
                    </button>
                    <button
                      onClick={() => {
                        setShowDelete(false);
                        setConfirmText("");
                        setError("");
                      }}
                      disabled={deleting}
                      className="border border-slate-300 text-slate-700 font-semibold px-5 py-2 rounded-lg text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {error && <p className="mt-4 text-sm font-medium text-red-700">{error}</p>}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
