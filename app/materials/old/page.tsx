
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Material = {
  id: number;
  title: string;
  course_code: string;
  description: string;
  file_path: string;
  created_at: string;
};

export default function OldCurriculum() {
  const router = useRouter();

  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    async function checkAccess() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, verification_status")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        router.replace("/login");
        return;
      }

      const isAdmin = profile.role === "admin";
      const isVerifiedStudent =
        profile.role === "student" &&
        profile.verification_status === "verified";

      if (!isAdmin && !isVerifiedStudent) {
        router.replace("/login");
        return;
      }

      await loadMaterials();
    }

    checkAccess();
  }, [router]);

  async function loadMaterials() {
    setLoading(true);

    const { data, error } = await supabase
      .from("materials")
      .select("*")
      .eq("curriculum", "Old Curriculum")
      .eq("status", "approved")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setMaterials(data || []);
    }

    setLoading(false);
  }

  async function handleLogout() {
    setLoggingOut(true);
    setMessage("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage("Unable to log out. Please try again.");
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  async function downloadMaterial(filePath: string, title: string) {
    const { data, error } = await supabase.storage
      .from("materials")
      .createSignedUrl(filePath, 60);

    if (error || !data?.signedUrl) {
      setMessage("Unable to download this material. Please try again.");
      return;
    }

    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.download = title;
    link.target = "_blank";
    link.click();
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <nav className="bg-green-950 text-white px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-4">
          <h1 className="text-xl font-bold">NISGS ART</h1>

          <div className="flex items-center gap-4">
            <a href="/" className="hover:text-green-300">
              Home
            </a>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-50"
            >
              {loggingOut ? "Logging Out..." : "Logout"}
            </button>
          </div>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-5">
          <div>
            <h1 className="text-3xl font-bold text-green-950">
              Old Curriculum Materials
            </h1>

            <p className="text-slate-600 mt-2">
              Access and download academic resources for the Old Curriculum.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href="/materials/upload"
              className="inline-flex items-center justify-center bg-green-600 text-white px-7 py-4 rounded-xl font-extrabold text-base shadow-lg hover:bg-green-700 transition duration-200"
            >
              + UPLOAD MATERIAL
            </a>

            <a
              href="/materials/my-uploads"
              className="inline-flex items-center justify-center bg-green-950 text-white px-7 py-4 rounded-xl font-extrabold text-base shadow-lg hover:bg-green-800 transition duration-200"
            >
              MY UPLOADS
            </a>
          </div>
        </div>

        {message && (
          <p className="mt-5 text-red-600">{message}</p>
        )}

        {loading ? (
          <p className="mt-8">Checking access and loading materials...</p>
        ) : materials.length === 0 ? (
          <div className="mt-8 bg-white p-8 rounded-xl shadow-sm">
            <p className="text-slate-600">
              No approved materials have been uploaded yet.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
            {materials.map((item) => (
              <div
                key={item.id}
                className="bg-white p-6 rounded-xl shadow-sm border border-slate-200"
              >
                <span className="text-sm font-semibold text-green-700">
                  {item.course_code}
                </span>

                <h2 className="text-xl font-bold mt-2 text-slate-900">
                  {item.title}
                </h2>

                <p className="text-slate-600 mt-3">
                  {item.description}
                </p>

                <button
                  onClick={() =>
                    downloadMaterial(item.file_path, item.title)
                  }
                  className="mt-5 bg-green-950 text-white px-5 py-3 rounded-lg font-bold hover:bg-green-800 transition"
                >
                  DOWNLOAD MATERIAL
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
