
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AdminDashboard() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [message, setMessage] = useState("");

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

      const { data: profile, error: profileError } =
        await supabase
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading Admin Dashboard...
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-green-950 text-white px-8 py-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">NISGS ART</h1>
          <p className="text-green-200 text-sm">
            Administrator Dashboard
          </p>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="bg-white text-green-950 px-5 py-2 rounded-lg font-semibold hover:bg-green-100 disabled:opacity-50"
        >
          {loggingOut ? "Logging out..." : "Logout"}
        </button>
      </header>

      <section className="max-w-7xl mx-auto p-8">
        <h2 className="text-2xl font-bold text-gray-900">
          Welcome, {adminName}
        </h2>

        <p className="text-gray-600 mt-2">
          Manage students, academic resources and NISGS ART updates.
        </p>

        {message && (
          <p className="text-red-600 mt-4">{message}</p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">

          {/* Student Verification */}
          <div className="bg-white p-6 rounded-xl shadow">
            <h3 className="text-lg font-bold text-green-950">
              Student Verification
            </h3>
            <p className="text-gray-600 mt-2">
              Review and approve student registrations.
            </p>
            <button
              onClick={() => router.push("/admin/students")}
              className="mt-5 bg-green-900 text-white px-4 py-2 rounded-lg"
            >
              Manage Students
            </button>
          </div>

          {/* Academic Materials */}
          <div className="bg-white p-6 rounded-xl shadow">
            <h3 className="text-lg font-bold text-green-950">
              Academic Materials
            </h3>
            <p className="text-gray-600 mt-2">
              Manage uploaded academic resources.
            </p>
            <button
              onClick={() => router.push("/admin/materials")}
              className="mt-5 bg-green-900 text-white px-4 py-2 rounded-lg"
            >
              Manage Materials
            </button>
          </div>

          {/* Course Management */}
          <div className="bg-white p-6 rounded-xl shadow border-t-4 border-green-800">
            <h3 className="text-lg font-bold text-green-950">
              Course Management
            </h3>
            <p className="text-gray-600 mt-2">
              Create and organize course folders for Old and New Curriculum across Years 1–5.
            </p>
            <button
              onClick={() => router.push("/admin/courses")}
              className="mt-5 bg-green-900 text-white px-4 py-2 rounded-lg"
            >
              Manage Courses
            </button>
          </div>

          {/* Executives */}
          <div className="bg-white p-6 rounded-xl shadow">
            <h3 className="text-lg font-bold text-green-950">
              Executives
            </h3>
            <p className="text-gray-600 mt-2">
              Update the executives information.
            </p>
            <button
              onClick={() => router.push("/admin/executives")}
              className="mt-5 bg-green-900 text-white px-4 py-2 rounded-lg"
            >
              Manage Executives
            </button>
          </div>

          {/* Spotlight */}
          <div className="bg-white p-6 rounded-xl shadow">
            <h3 className="text-lg font-bold text-green-950">
              Spotlight
            </h3>
            <p className="text-gray-600 mt-2">
              Publish student highlights and announcements.
            </p>
            <button
              onClick={() => router.push("/admin/spotlight")}
              className="mt-5 bg-green-900 text-white px-4 py-2 rounded-lg"
            >
              Manage Spotlight
            </button>
          </div>

          {/* Manage Admins */}
          <div className="bg-white p-6 rounded-xl shadow border-t-4 border-green-800">
            <h3 className="text-lg font-bold text-green-950">
              Manage Admins
            </h3>
            <p className="text-gray-600 mt-2">
              Appoint new administrators and manage existing admin privileges.
            </p>
            <button
              onClick={() => router.push("/admin/manage-admins")}
              className="mt-5 bg-green-900 text-white px-4 py-2 rounded-lg"
            >
              Manage Admins
            </button>
          </div>

        </div>
      </section>
    </main>
  );
}
