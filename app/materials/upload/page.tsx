
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function UploadMaterial() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [description, setDescription] = useState("");
  const [curriculum, setCurriculum] = useState("Old Curriculum");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  async function handleLogout() {
    setLoggingOut(true);
    setMessage("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessageType("error");
      setMessage("Unable to log out. Please try again.");
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!file) {
      setMessageType("error");
      setMessage("Please select a file.");
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setMessageType("error");
      setMessage("File size must not exceed 50MB.");
      return;
    }

    setLoading(true);

    try {
      const { data: { user }, error: userError } =
        await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Please log in before uploading materials.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, verification_status")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        throw new Error("Unable to verify your student account.");
      }

      if (
        profile.role !== "student" ||
        profile.verification_status !== "verified"
      ) {
        throw new Error("Only verified students can upload materials.");
      }

      const filePath = `${user.id}/${Date.now()}-${file.name}`;

      const { error: storageError } = await supabase.storage
        .from("materials")
        .upload(filePath, file);

      if (storageError) throw storageError;

      const { error: databaseError } = await supabase
        .from("materials")
        .insert({
          title,
          course_code: courseCode,
          description,
          curriculum,
          file_path: filePath,
          uploader_id: user.id,
          status: "pending",
        });

      if (databaseError) {
        await supabase.storage.from("materials").remove([filePath]);
        throw databaseError;
      }

      setMessageType("success");
      setMessage("Material submitted successfully! Await admin approval.");

      setTitle("");
      setCourseCode("");
      setDescription("");
      setCurriculum("Old Curriculum");
      setFile(null);

      const fileInput = document.getElementById(
        "material-file"
      ) as HTMLInputElement;

      if (fileInput) fileInput.value = "";
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <nav className="bg-green-950 text-white px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-4">
          <h1 className="text-xl font-extrabold text-white">NISGS ART</h1>

          <div className="flex items-center gap-4">
            <a href="/" className="text-white font-semibold hover:text-green-300">
              Home
            </a>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-bold disabled:opacity-50"
            >
              {loggingOut ? "Logging Out..." : "Logout"}
            </button>
          </div>
        </div>
      </nav>

      <section className="max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-extrabold text-green-950">
          Upload Academic Material
        </h1>

        <p className="text-slate-700 mt-2 leading-relaxed">
          Share useful academic resources with other students.
          All submissions require admin approval.
        </p>

        <form
          onSubmit={handleUpload}
          className="bg-white p-7 rounded-2xl shadow-md border border-slate-300 mt-8 space-y-5"
        >
          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Material Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Introduction to Surveying"
              required
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-950 bg-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-green-700"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Course Code
            </label>
            <input
              type="text"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="e.g. SVY 201"
              required
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-950 bg-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-green-700"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe this material"
              required
              rows={4}
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-950 bg-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-green-700"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Curriculum
            </label>
            <select
              value={curriculum}
              onChange={(e) => setCurriculum(e.target.value)}
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-950 bg-white focus:outline-none focus:ring-2 focus:ring-green-700"
            >
              <option value="Old Curriculum">Old Curriculum</option>
              <option value="New Curriculum">New Curriculum</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Select File
            </label>
            <input
              id="material-file"
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
              required
              onChange={(e) =>
                setFile(e.target.files?.[0] || null)
              }
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-900 bg-white file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-green-100 file:text-green-950 file:font-bold"
            />
            <p className="text-sm text-slate-700 mt-2 font-medium">
              PDF, Word, PowerPoint or Excel. Maximum size: 50MB.
            </p>
          </div>

          {message && (
            <p className={`text-sm font-semibold p-4 rounded-lg ${
              messageType === "success"
                ? "text-green-950 bg-green-100 border border-green-300"
                : "text-red-950 bg-red-100 border border-red-300"
            }`}>
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-700 text-white py-4 rounded-lg font-extrabold text-base hover:bg-green-800 transition disabled:opacity-50"
          >
            {loading ? "SUBMITTING..." : "SUBMIT FOR APPROVAL"}
          </button>
        </form>
      </section>
    </main>
  );
}
