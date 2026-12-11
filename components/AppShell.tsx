"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ArrowLeftIcon, BookIcon, HomeIcon, StarIcon, UserIcon } from "@/components/icons";

type Tab = { href: string; label: string; icon: typeof HomeIcon; match: (path: string) => boolean };

const TABS: Tab[] = [
  { href: "/", label: "Home", icon: HomeIcon, match: (p) => p === "/" },
  { href: "/materials", label: "Materials", icon: BookIcon, match: (p) => p.startsWith("/materials") },
  { href: "/spotlight", label: "Spotlight", icon: StarIcon, match: (p) => p.startsWith("/spotlight") || p.startsWith("/executives") },
  { href: "/account", label: "Account", icon: UserIcon, match: (p) => p.startsWith("/account") },
];

/** Whether someone is signed in on this device (read from the stored session, no network). */
export function useSignedIn() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  return signedIn;
}

type Props = {
  /** Shown in the top bar and as the page heading. */
  title?: string;
  subtitle?: string;
  /** Where the back arrow goes; "history" goes to the previous screen. Omit for no back arrow. */
  back?: string | "history";
  /** Extra buttons at the right of the page heading. */
  actions?: React.ReactNode;
  /** Hide the big page heading (the page draws its own). */
  hideHeading?: boolean;
  children: React.ReactNode;
};

export default function AppShell({ title, subtitle, back, actions, hideHeading, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const signedIn = useSignedIn();

  const goBack = () => {
    if (back === "history") {
      if (window.history.length > 1) router.back();
      else router.push("/");
    }
  };

  return (
    <div className="themed min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          {back ? (
            back === "history" ? (
              <button onClick={goBack} className="-ml-2 rounded-full p-2 hover:bg-surface-2" aria-label="Back">
                <ArrowLeftIcon size={22} />
              </button>
            ) : (
              <Link href={back} className="-ml-2 rounded-full p-2 hover:bg-surface-2" aria-label="Back">
                <ArrowLeftIcon size={22} />
              </Link>
            )
          ) : (
            <Link href="/" className="flex items-center gap-2.5" aria-label="NISGS ART home">
              <Image src="/nisgs-logo.png" alt="" width={36} height={36} className="h-9 w-9 object-contain" priority />
              <span className="leading-tight">
                <span className="block text-[15px] font-extrabold tracking-wide">NISGS ART</span>
                <span className="block text-[10px] font-semibold tracking-[0.18em] text-muted">UNILAG CHAPTER</span>
              </span>
            </Link>
          )}

          {back && title && <p className="truncate text-base font-bold">{title}</p>}

          <nav className="ml-auto hidden items-center gap-1 md:flex" aria-label="Main">
            {TABS.map((tab) => {
              const active = tab.match(pathname);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    active ? "bg-brand-soft text-brand-ink" : "text-muted hover:bg-surface-2 hover:text-fg"
                  }`}
                >
                  {tab.href === "/account" && signedIn === false ? "Sign in" : tab.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="pb-tabbar mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-8">
        {!hideHeading && title && (
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
              {subtitle && <p className="mt-1.5 text-sm text-muted sm:text-base">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
          </div>
        )}
        {children}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-lg md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Main"
      >
        <div className="mx-auto grid max-w-md grid-cols-4">
          {TABS.map((tab) => {
            const active = tab.match(pathname);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 pb-2.5 pt-2 text-[11px] font-semibold transition ${
                  active ? "text-brand-ink" : "text-muted"
                }`}
              >
                <span className={`rounded-full px-5 py-1 transition ${active ? "bg-brand-soft" : ""}`}>
                  <Icon size={22} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                {tab.href === "/account" && signedIn === false ? "Sign in" : tab.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

/** Card-style empty state used when a list has nothing to show. */
export function EmptyState({ icon, title, children }: { icon?: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      {icon && <div className="mb-4 rounded-2xl bg-brand-soft p-4 text-brand-ink">{icon}</div>}
      <h2 className="text-lg font-bold">{title}</h2>
      {children && <div className="mt-1.5 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}
