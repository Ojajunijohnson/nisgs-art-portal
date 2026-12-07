
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Material = {
  id: number;
  title: string;
  course_code: string;
  curriculum: string;
  description: string;
  file_path: string;
  status: string;
  uploader_id: string;
};

export default function MyUploads() {
  const router = useRouter();

  const [materials, setMaterials] = useState<Material[]>([]);
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const [editing, setEditing] = useState<Material | null>(null);
  const [title, setTitle] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [description, setDescription] = useState("");
  const [curriculum, setCurriculum] = useState("Old Curriculum");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadMaterials() {
    setLoading(true);

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setMessage("Please log in to view your uploads.");
      setLoading(false);
      return;
    }

    setUserId(userData.user.id);

    const { data, error } = await supabase
      .from("materials")
      .select("*")
      .eq("uploader_id", userData.user.id)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setMaterials((data || []) as Material[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadMaterials();
  }, []);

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

  function startEditing(material: Material) {
    setEditing(material);
    setTitle(material.title);
    setCourseCode(material.course_code);
    setDescription(material.description || "");
    setCurriculum(material.curriculum);
    setNewFile(null);
    setMessage("");
  }

  async function saveChanges(e: React.FormEvent) {
    e.preventDefault();

    if (!editing || !userId) return;

    setSaving(true);
    setMessage("");

    let updatedFilePath = editing.file_path;
    let uploadedNewFile = false;

    if (newFile) {
      const newPath = `${userId}/${Date.now()}-${newFile.name}`;

      const { error: uploadError } = await supabase.storage
        .from("materials")
        .upload(newPath, newFile);

      if (uploadError) {
        setMessage(uploadError.message);
        setSaving(false);
        return;
      }

      updatedFilePath = newPath;
      uploadedNewFile = true;
    }

    const { error } = await supabase
      .from("materials")
      .update({
        title,
        course_code: courseCode,
        description,
        curriculum,
        file_path: updatedFilePath,
      })
      .eq("id", editing.id)
      .eq("uploader_id", userId)
      .eq("status", "pending");

    if (error) {
      if (uploadedNewFile) {
        await supabase.storage
          .from("materials")
          .remove([updatedFilePath]);
      }

      setMessage(error.message);
      setSaving(false);
      return;
    }

    if (uploadedNewFile) {
      const { error: removeError } = await supabase.storage
        .from("materials")
        .remove([editing.file_path]);

      if (removeError) {
        setMessage(
          "Details updated, but the old file could not be removed."
        );
      }
    }

    setEditing(null);
    setNewFile(null);

    if (!message) {
      setMessage("Your submission has been updated successfully.");
    }

    await loadMaterials();
    setSaving(false);
  }

  async function deleteMaterial(material: Material) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${material.title}"?`
    );

    if (!confirmed) return;

    setMessage("");

    const { error: fileError } = await supabase.storage
      .from("materials")
      .remove([material.file_path]);

    if (fileError) {
      setMessage(fileError.message);
      return;
    }

    const { error } = await supabase
      .from("materials")
      .delete()
      .eq("id", material.id)
      .eq("uploader_id", userId)
      .eq("status", "pending");

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Submission deleted successfully.");
    await loadMaterials();
  }

  function statusStyle(status: string) {
    if (status === "approved") {
      return "bg-green-100 text-green-800";
    }

    if (status === "rejected") {
      return "bg-red-100 text-red-800";
    }

    return "bg-yellow-100 text-yellow-800";
  }

  return (
    <main className="min-h-screen bg-gray-100">

      <header className="bg-green-950 text-white p-6">
        <div className="max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">
              My Uploaded Materials
            </h1>

            <p className="text-green-200 mt-2">
              Track and manage your academic material submissions.
            </p>
          </div>

          <div className="flex gap-3">
            <a
              href="/account"
              className="border border-green-300 text-white px-5 py-3 rounded-lg font-bold"
            >
              My Account
            </a>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-lg font-bold disabled:opacity-50"
            >
              {loggingOut ? "Logging Out..." : "Logout"}
            </button>
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto p-6">

        {message && (
          <p className="bg-white p-4 rounded-lg mb-5 text-gray-800">
            {message}
          </p>
        )}

        {/* EDIT FORM */}
        {editing && (
          <form
            onSubmit={saveChanges}
            className="bg-white p-6 rounded-xl shadow mb-8 space-y-4"
          >
            <h2 className="text-xl font-bold text-gray-900">
              Edit Submission
            </h2>

            <input
              type="text"
              placeholder="Material Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full border p-3 rounded-lg text-gray-900"
            />

            <input
              type="text"
              placeholder="Course Code"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              required
              className="w-full border p-3 rounded-lg text-gray-900"
            />

            <textarea
              placeholder="Material Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border p-3 rounded-lg text-gray-900"
            />

            <select
              value={curriculum}
              onChange={(e) => setCurriculum(e.target.value)}
              className="w-full border p-3 rounded-lg text-gray-900"
            >
              <option>Old Curriculum</option>
              <option>New Curriculum</option>
            </select>

            <div>
              <label className="block font-semibold text-gray-800 mb-2">
                Replace File (Optional)
              </label>

              <input
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                onChange={(e) =>
                  setNewFile(e.target.files?.[0] || null)
                }
                className="w-full border p-3 rounded-lg text-gray-900"
              />
            </div>

            <div className="flex gap-3 flex-wrap">
              <button
                type="submit"
                disabled={saving}
                className="bg-green-800 text-white px-6 py-3 rounded-lg font-semibold disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>

              <button
                type="button"
                onClick={() => setEditing(null)}
                className="bg-gray-500 text-white px-6 py-3 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* UPLOAD SUMMARY */}
        <div className="grid md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white p-5 rounded-xl shadow">
            <p className="text-gray-600">Total Submissions</p>
            <h2 className="text-3xl font-bold text-gray-900">
              {materials.length}
            </h2>
          </div>

          <div className="bg-white p-5 rounded-xl shadow">
            <p className="text-gray-600">Pending</p>
            <h2 className="text-3xl font-bold text-yellow-600">
              {materials.filter((m) => m.status === "pending").length}
            </h2>
          </div>

          <div className="bg-white p-5 rounded-xl shadow">
            <p className="text-gray-600">Approved</p>
            <h2 className="text-3xl font-bold text-green-700">
              {materials.filter((m) => m.status === "approved").length}
            </h2>
          </div>
        </div>

        {/* MATERIAL LIST */}
        <div className="bg-white p-6 rounded-xl shadow">
          <h2 className="text-xl font-bold text-gray-900 mb-5">
            My Submissions
          </h2>

          {loading ? (
            <p className="text-gray-600">Loading your submissions...</p>
          ) : materials.length === 0 ? (
            <p className="text-gray-600">
              You have not uploaded any materials yet.
            </p>
          ) : (
            <div className="space-y-4">
              {materials.map((material) => (
                <div
                  key={material.id}
                  className="border p-5 rounded-xl"
                >
                  <div className="flex justify-between items-start gap-4 flex-wrap">
                    <div>
                      <h3 className="font-bold text-lg text-gray-900">
                        {material.title}
                      </h3>

                      <p className="text-gray-600 text-sm mt-1">
                        {material.course_code} • {material.curriculum}
                      </p>

                      <p className="text-gray-600 mt-2">
                        {material.description}
                      </p>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-sm font-semibold ${statusStyle(material.status)}`}
                    >
                      {material.status.toUpperCase()}
                    </span>
                  </div>

                  {material.status === "pending" && (
                    <div className="flex gap-3 mt-5 flex-wrap">
                      <button
                        onClick={() => startEditing(material)}
                        className="bg-green-800 text-white px-4 py-2 rounded-lg"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => deleteMaterial(material)}
                        className="bg-red-600 text-white px-4 py-2 rounded-lg"
                      >
                        Delete
                      </button>
                    </div>
                  )}

                  {material.status === "approved" && (
                    <p className="text-green-700 text-sm mt-4">
                      This material is published and available to students.
                    </p>
                  )}

                  {material.status === "rejected" && (
                    <p className="text-red-700 text-sm mt-4">
                      This submission was rejected. Please contact an administrator if you need clarification.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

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
