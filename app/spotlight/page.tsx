"use client";

/* eslint-disable @next/next/no-img-element -- spotlight images come from Supabase URLs of any size */

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell, { EmptyState } from "@/components/AppShell";
import { StarIcon, UsersIcon } from "@/components/icons";
import { supabase } from "@/lib/supabase";

type Spotlight = {
  id: number;
  title: string;
  description: string;
  image_url: string | null;
  created_at: string;
};

export default function SpotlightPage() {
  const router = useRouter();
  const [spotlights, setSpotlights] = useState<Spotlight[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    (async () => {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data, error } = await supabase.from("spotlights").select("*").order("created_at", { ascending: false });

      if (!active) return;
      if (error) setMessage("Couldn't load spotlight posts. Check your connection and try again.");
      else setSpotlights(data || []);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <AppShell
      title="Spotlight"
      subtitle="Achievements, research and announcements from the community."
      actions={
        <Link href="/executives" className="btn btn-secondary">
          <UsersIcon size={18} /> Executives
        </Link>
      }
    >
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="skeleton h-80" />
          ))}
        </div>
      ) : message ? (
        <p className="notice notice-error">{message}</p>
      ) : spotlights.length === 0 ? (
        <EmptyState icon={<StarIcon size={26} />} title="No spotlight posts yet">
          New stories and achievements will appear here.
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {spotlights.map((item) => (
            <SpotlightCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </AppShell>
  );
}

function SpotlightCard({ item }: { item: Spotlight }) {
  const [expanded, setExpanded] = useState(false);
  const long = item.description.length > 220;

  return (
    <article className="card overflow-hidden">
      {item.image_url && (
        <img src={item.image_url} alt={item.title} loading="lazy" className="aspect-[4/3] w-full bg-surface-2 object-cover" />
      )}
      <div className="p-5">
        <p className="text-xs font-semibold text-muted">
          {new Date(item.created_at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}
        </p>
        <h2 className="mt-1 text-lg font-bold leading-snug">{item.title}</h2>
        <p className={`mt-2 whitespace-pre-line text-sm text-muted ${long && !expanded ? "line-clamp-4" : ""}`}>
          {item.description}
        </p>
        {long && (
          <button onClick={() => setExpanded((v) => !v)} className="mt-2 text-sm font-bold text-brand-ink hover:underline">
            {expanded ? "Show less" : "Read more"}
          </button>
        )}
      </div>
    </article>
  );
}
