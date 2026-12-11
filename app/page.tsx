"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import {
  ArrowRightIcon,
  BookIcon,
  FolderIcon,
  PhoneIcon,
  SearchIcon,
  StarIcon,
  UploadIcon,
  UsersIcon,
} from "@/components/icons";
import { RecentFiles } from "@/components/materials";
import { supabase } from "@/lib/supabase";

type Viewer =
  | { state: "loading" }
  | { state: "guest" }
  | { state: "member"; firstName: string; verified: boolean };

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function Home() {
  const [viewer, setViewer] = useState<Viewer>({ state: "loading" });

  useEffect(() => {
    let active = true;

    async function load(userId: string | undefined) {
      if (!userId) {
        if (active) setViewer({ state: "guest" });
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("full_name, role, verification_status")
        .eq("id", userId)
        .maybeSingle();
      if (!active) return;
      setViewer({
        state: "member",
        firstName: (data?.full_name || "").trim().split(/\s+/)[0] || "",
        verified: data?.role === "admin" || data?.verification_status === "verified",
      });
    }

    supabase.auth.getSession().then(({ data }) => load(data.session?.user.id));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") load(session?.user.id);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return (
    <AppShell>
      {viewer.state === "loading" ? (
        <div className="space-y-4">
          <div className="skeleton h-44" />
          <div className="skeleton h-14" />
          <div className="grid grid-cols-2 gap-3">
            <div className="skeleton h-28" />
            <div className="skeleton h-28" />
          </div>
        </div>
      ) : viewer.state === "member" ? (
        <MemberHome firstName={viewer.firstName} verified={viewer.verified} />
      ) : (
        <GuestHome />
      )}
    </AppShell>
  );
}

function MemberHome({ firstName, verified }: { firstName: string; verified: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const tiles = [
    { href: "/materials/new", label: "New Curriculum", icon: BookIcon },
    { href: "/materials/old", label: "Old Curriculum", icon: FolderIcon },
    { href: "/materials/upload", label: "Upload a file", icon: UploadIcon },
    { href: "/executives", label: "Executives", icon: UsersIcon },
  ];

  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-strong to-brand-deep p-6 text-white shadow-card sm:p-8">
        <Image
          src="/nisgs-logo.png"
          alt=""
          width={220}
          height={220}
          className="pointer-events-none absolute -right-10 -top-8 h-48 w-48 opacity-10 sm:h-56 sm:w-56"
        />
        <p className="text-sm font-semibold text-green-200">{greeting()}</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {firstName ? `${firstName}, ready to study?` : "Ready to study?"}
        </h1>
        <p className="mt-2 max-w-md text-sm text-green-100/90">
          Notes, past questions and more for every course, sorted by year and semester.
        </p>

        <form
          className="relative mt-5 max-w-lg"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`/materials?q=${encodeURIComponent(query.trim())}`);
          }}
        >
          <SearchIcon size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses, e.g. SVG 201"
            aria-label="Search courses"
            className="w-full rounded-2xl border-0 bg-white py-3.5 pl-12 pr-4 text-base text-slate-900 placeholder:text-slate-500 outline-none focus:ring-4 focus:ring-white/30"
          />
        </form>
      </section>

      {!verified && (
        <p className="notice notice-warning">
          Your account is waiting for an administrator to verify it. You&apos;ll be able to open
          materials once it&apos;s approved.
        </p>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="card flex flex-col gap-3 p-4 transition hover:border-brand/50 active:scale-[0.98]">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
              <Icon size={22} />
            </span>
            <span className="font-bold leading-tight">{label}</span>
          </Link>
        ))}
      </section>

      <RecentFiles title="Pick up where you left off" />

      <section className="grid gap-3 md:grid-cols-2">
        <Link href="/spotlight" className="card group flex items-center gap-4 p-5 transition hover:border-brand/50">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-600 dark:text-amber-400">
            <StarIcon size={24} />
          </span>
          <span className="flex-1">
            <span className="block font-bold">ART Spotlight</span>
            <span className="block text-sm text-muted">Achievements, research and announcements</span>
          </span>
          <ArrowRightIcon size={18} className="text-muted transition group-hover:translate-x-0.5" />
        </Link>
        <Link href="/executives" className="card group flex items-center gap-4 p-5 transition hover:border-brand/50">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
            <UsersIcon size={24} />
          </span>
          <span className="flex-1">
            <span className="block font-bold">Meet the executives</span>
            <span className="block text-sm text-muted">The team behind the Academic Research Team</span>
          </span>
          <ArrowRightIcon size={18} className="text-muted transition group-hover:translate-x-0.5" />
        </Link>
      </section>

      <Footer />
    </div>
  );
}

function GuestHome() {
  const features = [
    {
      icon: BookIcon,
      title: "Every course in one place",
      text: "Notes, past questions and textbooks sorted by curriculum, year, semester and course.",
    },
    {
      icon: UploadIcon,
      title: "Share what helped you",
      text: "Upload useful files for your classmates. Admins check every upload first.",
    },
    {
      icon: StarIcon,
      title: "Stay in the loop",
      text: "Spotlight stories, announcements and the executives who run the team.",
    },
  ];

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-strong to-brand-deep px-6 py-10 text-white shadow-card sm:px-10 sm:py-14">
        <Image
          src="/nisgs-logo.png"
          alt=""
          width={320}
          height={320}
          className="pointer-events-none absolute -right-16 -top-10 h-64 w-64 opacity-10 sm:h-80 sm:w-80"
          priority
        />
        <p className="text-xs font-bold tracking-[0.2em] text-green-200">ACADEMIC RESEARCH TEAM</p>
        <h1 className="mt-3 max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
          Learn. Research. <span className="text-accent">Share.</span>
        </h1>
        <p className="mt-4 max-w-lg text-base text-green-100/90">
          The academic resource centre for Surveying and Geo-informatics students at the
          University of Lagos.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/signup" className="btn bg-white px-6 text-brand-deep hover:bg-green-50">
            Create account <ArrowRightIcon size={18} />
          </Link>
          <Link href="/login" className="btn border border-white/30 px-6 text-white hover:bg-white/10">
            Sign in
          </Link>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {features.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
              <Icon size={22} />
            </span>
            <h2 className="mt-4 font-bold">{title}</h2>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </div>
        ))}
      </section>

      <section className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
          <PhoneIcon size={24} />
        </span>
        <div className="flex-1">
          <h2 className="font-bold">Get the NISGS ART app</h2>
          <p className="text-sm text-muted">Free for Android, and installable on iPhone, Windows and Mac.</p>
        </div>
        <Link href="/download" className="btn btn-primary">
          Download
        </Link>
      </section>

      <Footer />
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line pt-6 text-center text-sm text-muted">
      <p className="font-semibold text-fg">NISGS ART · UNILAG Chapter</p>
      <p className="mt-1">Academic Research Team, Surveying and Geo-informatics</p>
      <div className="mt-3 flex justify-center gap-5">
        <Link href="/download" className="hover:text-fg">
          Get the app
        </Link>
        <Link href="/privacy" className="hover:text-fg">
          Privacy
        </Link>
      </div>
      <p className="mt-3 text-xs">© {new Date().getFullYear()} NISGS ART</p>
    </footer>
  );
}
