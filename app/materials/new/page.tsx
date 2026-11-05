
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
};

export default function NewCurriculum() {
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
      .eq("curriculum", "New Curriculum")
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

  async function downloadMaterial(material: Material) {
    const { data, error } = await supabase.storage
      .from("materials")
      .createSignedUrl(material.file_path, 3600);

    if (error || !data?.signedUrl) {
      setMessage(error?.message || "Unable to download this material.");
      return;
    }

    window.open(data.signedUrl, "_blank");
  }

  return (
    <main className="min-h-screen bg-gray-100">

      <header className="bg-green-950 text-white p-6">
        <div className="max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">
              New Curriculum Materials
            </h1>

            <p className="text-green-200 mt-2">
              Access academic resources for the New Curriculum.
            </p>
          </div>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-lg font-bold disabled:opacity-50"
          >
            {loggingOut ? "Logging Out..." : "Logout"}
          </button>
        </div>
      </header>

      <section className="max-w-6xl mx-auto p-6">

        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            Available Materials
          </h2>

          <div className="flex flex-wrap gap-3">
            <a
              href="/materials/upload"
              className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold"
            >
              + UPLOAD MATERIAL
            </a>

            <a
              href="/materials/my-uploads"
              className="bg-green-950 hover:bg-green-800 text-white px-6 py-3 rounded-lg font-bold"
            >
              MY UPLOADS
            </a>
          </div>
        </div>

        {message && (
          <p className="text-red-700 mb-4">
            {message}
          </p>
        )}

        {loading ? (
          <p className="text-gray-700">
            Checking access and loading materials...
          </p>
        ) : materials.length === 0 ? (
          <div className="bg-white p-8 rounded-xl shadow text-center">
            <h3 className="font-bold text-gray-900 text-lg">
              No Materials Available Yet
            </h3>

            <p className="text-gray-600 mt-2">
              Approved New Curriculum materials will appear here.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {materials.map((material) => (
              <div
                key={material.id}
                className="bg-white p-6 rounded-xl shadow"
              >
                <h3 className="text-lg font-bold text-gray-900">
                  {material.title}
                </h3>

                <p className="text-green-800 font-semibold text-sm mt-2">
                  {material.course_code}
                </p>

                <p className="text-gray-600 mt-3">
                  {material.description}
                </p>

                <button
                  onClick={() => downloadMaterial(material)}
                  className="bg-green-950 hover:bg-green-800 text-white px-5 py-3 rounded-lg mt-5 font-semibold"
                >
                  Download Material
                </button>
              </div>
            ))}
          </div>
        )}

        <a
          href="/materials"
          className="inline-block mt-8 text-green-900 font-semibold hover:underline"
        >
          ← Back to Academic Materials
        </a>

      </section>
    </main>
  );
}
