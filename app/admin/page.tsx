"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AppShell from "@/components/AppShell";
import {
  BookIcon,
  ChevronRightIcon,
  ClockIcon,
  DownloadIcon,
  ExternalIcon,
  FolderIcon,
  LogoutIcon,
  ShieldIcon,
  StarIcon,
  UsersIcon,
} from "@/components/icons";

type Counts = { pending: number; materials: number; courses: number; students: number };

const GROUPS = [
  {
    title: "Content",
    items: [
      {
        href: "/admin/materials",
        title: "Academic materials",
        text: "Approve uploads and manage course files.",
        icon: BookIcon,
        showsPending: true,
      },
      {
        href: "/admin/import-drive",
        title: "Import from Google Drive",
        text: "Bring a shared Drive folder into course folders.",
        icon: DownloadIcon,
      },
      {
        href: "/admin/courses",
        title: "Courses",
        text: "Course folders for both curricula, Years 1–5.",
        icon: FolderIcon,
      },
    ],
  },
  {
    title: "Community",
    items: [
      {
        href: "/admin/spotlight",
        title: "Spotlight",
        text: "Student highlights and announcements.",
        icon: StarIcon,
      },
      {
        href: "/admin/executives",
        title: "Executives",
        text: "Names, roles and photos of the executives.",
        icon: UsersIcon,
      },
      {
        href: "/admin/manage-admins",
        title: "Administrators",
        text: "Appoint admins and manage admin access.",
        icon: ShieldIcon,
      },
    ],
  },
];

/** Number of rows matching a query, or null if it couldn't be counted. */
async function count(table: string, column?: string, value?: string) {
  let query = supabase.from(table).select("id", { count: "exact", head: true });
  if (column && value) query = query.eq(column, value);
  const { count: n, error } = await query;
  return error ? null : n;
}

export default function AdminDashboard() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [message, setMessage] = useState("");
  const [counts, setCounts] = useState<Partial<Counts>>({});

  useEffect(() => {
    async function checkAdmin() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", user.id)
        .single();

      if (profileError || profile?.role !== "admin") {
        router.replace("/login");
        return;
      }

      setAdminName(profile.full_name);
      setLoading(false);

      // Figures for the overview; any that fail are simply left blank.
      const [pending, materials, courses, students] = await Promise.all([
        count("materials", "status", "pending"),
        count("materials", "status", "approved"),
        count("courses"),
        count("profiles", "role", "student"),
      ]);
      setCounts({
        pending: pending ?? undefined,
        materials: materials ?? undefined,
        courses: courses ?? undefined,
        students: students ?? undefined,
      });
    }

    checkAdmin();
  }, [router]);

  async function handleLogout() {
    setLoggingOut(true);
    setMessage("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage("Logout failed. Please try again.");
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
  }

  const firstName = adminName.trim().split(/\s+/)[0];
  const pending = counts.pending ?? 0;
  const fmt = (n?: number) => (n === undefined ? "–" : n.toLocaleString());

  const stats = [
    { label: "Materials", value: counts.materials },
    { label: "Courses", value: counts.courses },
    { label: "Students", value: counts.students },
  ];

  return (
    <AppShell title="Admin dashboard" hideHeading>
      {loading ? (
        <div className="space-y-5">
          <div className="skeleton h-40 rounded-3xl" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-24" />
            ))}
          </div>
          <div className="skeleton h-64" />
        </div>
      ) : (
        <div className="space-y-7">
          {/* Control-room banner: darker than the student home, with a shield instead of the logo */}
          <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-brand-deep p-6 text-white shadow-card sm:p-8">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
                backgroundSize: "28px 28px",
              }}
            />
            <ShieldIcon
              size={150}
              strokeWidth={1.2}
              className="pointer-events-none absolute -right-6 -top-4 text-green-400/15 sm:-right-2"
            />

            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-amber-950">
                <ShieldIcon size={13} strokeWidth={2.4} />
                Admin
              </span>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {firstName ? `Welcome back, ${firstName}` : "Admin dashboard"}
              </h1>
              <p className="mt-1.5 text-sm text-green-100/80">NISGS ART control panel</p>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/" className="btn bg-white text-brand-deep hover:bg-green-50 active:scale-[0.98]">
                  <ExternalIcon size={17} />
                  Open portal
                </Link>
                <button
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="btn border border-white/30 text-white hover:bg-white/10 active:scale-[0.98]"
                >
                  <LogoutIcon size={17} />
                  {loggingOut ? "Logging out..." : "Log out"}
                </button>
              </div>
            </div>
          </section>

          {message && <p className="notice notice-error">{message}</p>}

          {/* At a glance */}
          <section aria-label="Overview" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link
              href="/admin/materials"
              className={`col-span-2 flex items-center gap-4 rounded-2xl border p-4 transition active:scale-[0.98] sm:col-span-1 ${
                pending > 0
                  ? "border-amber-400/50 bg-warning-soft text-warning hover:border-amber-400"
                  : "border-line bg-surface hover:border-brand/50"
              }`}
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  pending > 0 ? "bg-amber-400 text-amber-950" : "bg-brand-soft text-brand-ink"
                }`}
              >
                <ClockIcon size={22} />
              </span>
              <span>
                <span className="block text-2xl font-extrabold leading-none">{fmt(counts.pending)}</span>
                <span className={`mt-1 block text-xs font-semibold ${pending > 0 ? "" : "text-muted"}`}>
                  {pending > 0 ? "Waiting for approval" : "Nothing to approve"}
                </span>
              </span>
            </Link>
            {stats.map(({ label, value }) => (
              <div key={label} className="card p-4">
                <span className="block text-2xl font-extrabold leading-none">{fmt(value)}</span>
                <span className="mt-1 block text-xs font-semibold text-muted">{label}</span>
              </div>
            ))}
          </section>

          {/* Tools */}
          {GROUPS.map((group) => (
            <section key={group.title} aria-labelledby={`group-${group.title}`}>
              <h2 id={`group-${group.title}`} className="eyebrow mb-3">
                {group.title}
              </h2>
              <div className="card divide-y divide-line overflow-hidden">
                {group.items.map(({ href, title, text, icon: Icon, ...rest }) => {
                  const badge = "showsPending" in rest && pending > 0 ? pending : 0;
                  return (
                    <Link key={href} href={href} className="group flex items-center gap-4 px-5 py-4 transition hover:bg-surface-2">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                        <Icon size={20} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 font-bold">
                          {title}
                          {badge > 0 && (
                            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-amber-950">
                              {badge} waiting
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted">{text}</span>
                      </span>
                      <ChevronRightIcon size={18} className="shrink-0 text-muted transition group-hover:translate-x-0.5" />
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </AppShell>
  );
}
