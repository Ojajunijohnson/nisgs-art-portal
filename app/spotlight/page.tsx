
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
  const [currentYear, setCurrentYear] = useState("2026");

  useEffect(() => {
    async function checkAccess() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        router.replace("/login");
        return;
      }

      setCurrentYear(String(new Date().getFullYear()));
      await loadSpotlights();
    }

    checkAccess();
  }, [router]);

  async function loadSpotlights() {
    const { data, error } = await supabase
      .from("spotlights")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("Unable to load spotlight posts.");
    } else {
      setSpotlights(data || []);
    }

    setLoading(false);
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <nav className="bg-green-950 text-white px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <h1 className="text-xl font-bold">NISGS ART</h1>

          <a href="/" className="hover:text-green-300">
            Home
          </a>
        </div>
      </nav>

      <section className="bg-green-950 text-white px-6 py-16 text-center">
        <h1 className="text-4xl font-extrabold">
          NISGS ART Spotlight
        </h1>

        <p className="mt-4 text-green-100 max-w-2xl mx-auto">
          Celebrating achievements, creativity, research,
          and outstanding contributions within our community.
        </p>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-14">
        {loading ? (
          <p className="text-center text-slate-600">
            Checking access and loading spotlight posts...
          </p>
        ) : message ? (
          <p className="text-center text-red-600">{message}</p>
        ) : spotlights.length === 0 ? (
          <div className="bg-white rounded-xl p-10 text-center shadow-sm">
            <h2 className="text-xl font-bold">
              No Spotlight Posts Yet
            </h2>

            <p className="text-slate-600 mt-2">
              New spotlight stories and achievements will appear here.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {spotlights.map((item) => (
              <article
                key={item.id}
                className="bg-white rounded-2xl overflow-hidden shadow-md border border-slate-200"
              >
                {item.image_url && (
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="w-full h-64 object-cover"
                  />
                )}

                <div className="p-6">
                  <h2 className="text-xl font-bold">
                    {item.title}
                  </h2>

                  <p className="text-slate-600 mt-3 whitespace-pre-line">
                    {item.description}
                  </p>

                  <p className="text-sm text-slate-400 mt-5">
                    {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="bg-green-950 text-white text-center px-6 py-6">
        <p className="text-sm">
          © {currentYear} NISGS ART. All rights reserved.
        </p>
      </footer>
    </main>
  );
}
