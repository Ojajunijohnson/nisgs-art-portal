
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Executive = {
  id: number;
  full_name: string;
  position: string;
  academic_level: string;
  image_url: string | null;
  display_image?: string;
};

export default function ExecutivesPage() {
  const router = useRouter();

  const [executives, setExecutives] = useState<Executive[]>([]);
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
      await loadExecutives();
    }

    checkAccess();
  }, [router]);

  async function loadExecutives() {
    setLoading(true);
    setMessage("");

    const { data, error } = await supabase
      .from("executives")
      .select("*")
      .order("id", { ascending: true });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    const updatedExecutives = await Promise.all(
      (data || []).map(async (item) => {
        if (!item.image_url) return item;

        try {
          const response = await fetch("/api/executive-image", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              image_path: item.image_url,
            }),
          });

          if (!response.ok) return item;

          const result = await response.json();

          return {
            ...item,
            display_image: result.signedUrl || "",
          };
        } catch {
          return item;
        }
      })
    );

    setExecutives(updatedExecutives);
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
          Meet Our Executives
        </h1>

        <p className="mt-4 text-green-100 max-w-2xl mx-auto">
          Meet the dedicated leaders driving the vision, activities,
          and growth of NISGS Academic Research Team.
        </p>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-14">
        {loading ? (
          <p className="text-center text-slate-600">
            Checking access and loading executives...
          </p>
        ) : message ? (
          <p className="text-center text-red-600">{message}</p>
        ) : executives.length === 0 ? (
          <div className="bg-white rounded-xl p-10 text-center shadow-sm">
            <h2 className="text-xl font-bold">
              No Executives Added Yet
            </h2>

            <p className="text-slate-600 mt-2">
              Executive profiles will appear here once they are published.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {executives.map((executive) => (
              <div
                key={executive.id}
                className="bg-white rounded-2xl overflow-hidden shadow-md border border-slate-200 hover:shadow-xl transition"
              >
                <div className="h-72 bg-green-100 flex items-center justify-center overflow-hidden">
                  {executive.display_image ? (
                    <img
                      src={executive.display_image}
                      alt={executive.full_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-green-800 text-6xl font-bold">
                      {executive.full_name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="p-6 text-center">
                  <h2 className="text-xl font-bold">
                    {executive.full_name}
                  </h2>

                  <p className="text-green-700 font-semibold mt-2">
                    {executive.position}
                  </p>

                  <p className="text-slate-500 text-sm mt-2">
                    {executive.academic_level}
                  </p>
                </div>
              </div>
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
