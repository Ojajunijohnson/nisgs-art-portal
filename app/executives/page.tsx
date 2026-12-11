"use client";

/* eslint-disable @next/next/no-img-element -- executive photos are short-lived signed Supabase URLs */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell, { EmptyState } from "@/components/AppShell";
import { UsersIcon } from "@/components/icons";
import { supabase } from "@/lib/supabase";

type Executive = {
  id: number;
  full_name: string;
  position: string;
  academic_level: string;
  image_url: string | null;
  display_image?: string;
};

async function signedPhoto(path: string): Promise<string> {
  try {
    const response = await fetch("/api/executive-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_path: path }),
    });
    if (!response.ok) return "";
    const result = await response.json();
    return result.signedUrl || "";
  } catch {
    return "";
  }
}

export default function ExecutivesPage() {
  const router = useRouter();
  const [executives, setExecutives] = useState<Executive[]>([]);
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

      const { data, error } = await supabase.from("executives").select("*").order("id", { ascending: true });

      if (error) {
        if (active) {
          setMessage("Couldn't load the executives. Check your connection and try again.");
          setLoading(false);
        }
        return;
      }

      const withPhotos = await Promise.all(
        (data || []).map(async (item: Executive) =>
          item.image_url ? { ...item, display_image: await signedPhoto(item.image_url) } : item
        )
      );

      if (!active) return;
      setExecutives(withPhotos);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <AppShell
      title="Executives"
      subtitle="The team leading the NISGS Academic Research Team."
      back="/spotlight"
    >
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton aspect-[3/4]" />
          ))}
        </div>
      ) : message ? (
        <p className="notice notice-error">{message}</p>
      ) : executives.length === 0 ? (
        <EmptyState icon={<UsersIcon size={26} />} title="No executives added yet">
          Executive profiles will appear here once they&apos;re published.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {executives.map((executive) => (
            <div key={executive.id} className="card overflow-hidden">
              <div className="flex aspect-square items-center justify-center bg-brand-soft">
                {executive.display_image ? (
                  <img src={executive.display_image} alt={executive.full_name} loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-5xl font-extrabold text-brand-ink">
                    {executive.full_name.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="p-3.5 sm:p-4">
                <h2 className="font-bold leading-snug">{executive.full_name}</h2>
                <p className="mt-0.5 text-sm font-semibold text-brand-ink">{executive.position}</p>
                {executive.academic_level && <p className="mt-0.5 text-xs text-muted">{executive.academic_level}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
