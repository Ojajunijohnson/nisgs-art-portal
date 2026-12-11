"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AppShell from "@/components/AppShell";
import { ChevronRightIcon, LogoutIcon, PhoneIcon, ShieldIcon, UploadIcon, FolderIcon } from "@/components/icons";
import { clearRecentFiles } from "@/lib/materials";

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
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setError("Couldn't sign out. Please try again.");
      setSigningOut(false);
      return;
    }
    clearRecentFiles();
    router.replace("/login");
  }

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
      clearRecentFiles();
      setDeleted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete your account.");
      setDeleting(false);
    }
  }

  if (deleted) {
    return (
      <AppShell title="Account deleted">
        <div className="card mx-auto max-w-md p-6 text-center sm:p-8">
          <p className="text-muted">
            Your NISGS ART account and personal information have been deleted. Thank you for being
            part of the community.
          </p>
          <Link href="/" className="btn btn-primary mt-6">
            Back to home
          </Link>
        </div>
      </AppShell>
    );
  }

  const isAdmin = profile?.role === "admin";
  const verified = isAdmin || profile?.verification_status === "verified";
  const initial = (profile?.full_name || email || "?").trim().charAt(0).toUpperCase();

  const menu = [
    { href: "/materials/my-uploads", label: "My uploads", icon: FolderIcon },
    { href: "/materials/upload", label: "Upload a file", icon: UploadIcon },
    ...(isAdmin ? [{ href: "/admin", label: "Admin dashboard", icon: ShieldIcon }] : []),
    { href: "/download", label: "Get the app", icon: PhoneIcon },
    { href: "/privacy", label: "Privacy policy", icon: ShieldIcon },
  ];

  return (
    <AppShell title="Account" hideHeading>
      {loading ? (
        <div className="mx-auto max-w-2xl space-y-4">
          <div className="skeleton h-40" />
          <div className="skeleton h-56" />
        </div>
      ) : (
        <div className="mx-auto max-w-2xl space-y-5">
          <section className="card overflow-hidden">
            <div className="flex items-center gap-4 bg-gradient-to-br from-brand-strong to-brand-deep p-5 text-white sm:p-6">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/15 text-2xl font-extrabold ring-2 ring-white/30">
                {initial}
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-extrabold">{profile?.full_name || "Your account"}</h1>
                <p className="truncate text-sm text-green-100/90">{email}</p>
                <span
                  className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    verified ? "bg-white/15 text-white" : "bg-amber-300 text-amber-950"
                  }`}
                >
                  {isAdmin ? "Administrator" : verified ? "Verified student" : "Awaiting verification"}
                </span>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 p-5 text-sm sm:p-6">
              <div>
                <dt className="text-muted">Matric number</dt>
                <dd className="font-semibold">{profile?.matric_number || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted">Level</dt>
                <dd className="font-semibold">
                  {profile?.academic_level
                    ? profile.academic_level.toLowerCase().includes("level")
                      ? profile.academic_level
                      : `${profile.academic_level} Level`
                    : "—"}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted">Department</dt>
                <dd className="font-semibold">{profile?.department || "—"}</dd>
              </div>
            </dl>
          </section>

          <nav className="card divide-y divide-line overflow-hidden" aria-label="Account">
            {menu.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className="flex items-center gap-3.5 px-5 py-4 font-semibold hover:bg-surface-2">
                <Icon size={20} className="text-brand-ink" />
                <span className="flex-1">{label}</span>
                <ChevronRightIcon size={18} className="text-muted" />
              </Link>
            ))}
            <button
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex w-full items-center gap-3.5 px-5 py-4 text-left font-semibold hover:bg-surface-2 disabled:opacity-60"
            >
              <LogoutIcon size={20} className="text-muted" />
              <span className="flex-1">{signingOut ? "Signing out..." : "Sign out"}</span>
            </button>
          </nav>

          <section className="card p-5 sm:p-6">
            <h2 className="font-bold text-danger">Delete account</h2>
            <p className="mt-2 text-sm text-muted">
              This permanently deletes your account, profile and any uploads that haven&apos;t been
              approved. Approved materials stay available to other students but are no longer linked
              to you. This can&apos;t be undone.
            </p>

            {isAdmin ? (
              <p className="notice notice-warning mt-4">
                You are an administrator. Ask another administrator to remove your admin role before
                deleting your account.
              </p>
            ) : !showDelete ? (
              <button onClick={() => setShowDelete(true)} className="btn mt-4 border border-danger/40 text-danger hover:bg-danger-soft">
                Delete my account
              </button>
            ) : (
              <div className="mt-4">
                <label htmlFor="confirm" className="field-label">
                  Type {CONFIRM_WORD} to confirm
                </label>
                <input
                  id="confirm"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  autoComplete="off"
                  className="input sm:w-64"
                />
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    onClick={handleDelete}
                    disabled={confirmText.trim() !== CONFIRM_WORD || deleting}
                    className="btn btn-danger"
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
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          {error && <p className="notice notice-error">{error}</p>}
        </div>
      )}
    </AppShell>
  );
}
