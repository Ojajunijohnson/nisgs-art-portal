
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Executive = {
  id: number;
  full_name: string;
  position: string;
  academic_level: string;
  image_url: string | null;
  display_image?: string;
};

export default function ManageExecutives() {
  const [executives, setExecutives] = useState<Executive[]>([]);
  const [fullName, setFullName] = useState("");
  const [position, setPosition] = useState("");
  const [academicLevel, setAcademicLevel] = useState("500 Level");
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadExecutives();
  }, []);

  async function loadExecutives() {
    const { data, error } = await supabase
      .from("executives")
      .select("*")
      .order("id", { ascending: true });

    if (error) {
      console.error("Loading executives error:", error);
      setMessage("Unable to load executives: " + error.message);
      return;
    }

    const updatedExecutives = await Promise.all(
      (data || []).map(async (item) => {
        if (!item.image_url) return item;

        const { data: imageData, error: imageError } =
          await supabase.storage
            .from("executive-images")
            .createSignedUrl(item.image_url, 3600);

        if (imageError) {
          console.error("Executive image error:", imageError);
        }

        return {
          ...item,
          display_image: imageError ? "" : imageData?.signedUrl || "",
        };
      })
    );

    setExecutives(updatedExecutives);
  }

  function handleImageChange(file: File | null) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select a valid image.");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setMessage("Image must not exceed 20MB.");
      return;
    }

    setImage(file);
    setPreview(URL.createObjectURL(file));
    setMessage("");
  }

  async function addExecutive(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!fullName.trim() || !position.trim()) {
      setMessage("Please enter the executive's name and position.");
      return;
    }

    setLoading(true);
    setMessage("");

    let uploadedPath = "";

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) {
        throw new Error("Authentication error: " + userError.message);
      }

      if (!userData.user) {
        throw new Error("Please log in again.");
      }

      if (image) {
        const filePath =
          `${userData.user.id}/${Date.now()}-${image.name}`;

        const { error: uploadError } = await supabase.storage
          .from("executive-images")
          .upload(filePath, image);

        if (uploadError) {
          throw new Error("Image upload failed: " + uploadError.message);
        }

        uploadedPath = filePath;
      }

      const { error: insertError } = await supabase
        .from("executives")
        .insert({
          full_name: fullName.trim(),
          position: position.trim(),
          academic_level: academicLevel,
          image_url: uploadedPath || null,
        });

      if (insertError) {
        throw new Error("Database insert failed: " + insertError.message);
      }

      setFullName("");
      setPosition("");
      setAcademicLevel("500 Level");
      setImage(null);
      setPreview("");

      setMessage("Executive added successfully!");

      await loadExecutives();
    } catch (error: unknown) {
      console.error("Executive operation error:", error);

      let errorMessage = "An unexpected error occurred.";

      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === "object" && error !== null) {
        errorMessage = JSON.stringify(error);
      }

      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from("executive-images")
          .remove([uploadedPath]);

        if (cleanupError) {
          console.error("Image cleanup error:", cleanupError);
        }
      }

      setMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  }

  async function deleteExecutive(item: Executive) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${item.full_name}?`
    );

    if (!confirmed) return;

    setMessage("");

    if (item.image_url) {
      const { error: imageError } = await supabase.storage
        .from("executive-images")
        .remove([item.image_url]);

      if (imageError) {
        setMessage("Unable to delete picture: " + imageError.message);
        return;
      }
    }

    const { error } = await supabase
      .from("executives")
      .delete()
      .eq("id", item.id);

    if (error) {
      setMessage("Unable to delete executive: " + error.message);
      return;
    }

    setMessage("Executive deleted successfully!");
    await loadExecutives();
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">
      <nav className="bg-green-950 text-white px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <h1 className="text-xl font-bold">NISGS ART</h1>

          <a href="/admin" className="hover:text-green-300">
            Admin Dashboard
          </a>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold text-green-950">
          Manage Executives
        </h1>

        <p className="text-slate-600 mt-2">
          Add and manage NISGS ART executive profiles.
        </p>

        <form
          onSubmit={addExecutive}
          className="bg-white p-7 rounded-2xl shadow-sm mt-8 space-y-5"
        >
          <h2 className="text-xl font-bold">Add New Executive</h2>

          <div>
            <label className="block font-semibold mb-2">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-3"
              placeholder="Enter full name"
              required
            />
          </div>

          <div>
            <label className="block font-semibold mb-2">Position</label>
            <input
              type="text"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-3"
              placeholder="e.g. President, Secretary"
              required
            />
          </div>

          <div>
            <label className="block font-semibold mb-2">
              Academic Level
            </label>
            <select
              value={academicLevel}
              onChange={(e) => setAcademicLevel(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-3 bg-white"
            >
              <option>100 Level</option>
              <option>200 Level</option>
              <option>300 Level</option>
              <option>400 Level</option>
              <option>500 Level</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-2">
              Executive Picture
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                handleImageChange(e.target.files?.[0] || null)
              }
              className="w-full border border-slate-300 rounded-lg p-3"
            />
            <p className="text-sm text-slate-500 mt-2">
              Maximum image size: 20MB.
            </p>
          </div>

          {preview && (
            <div>
              <p className="font-semibold mb-2">Image Preview</p>
              <img
                src={preview}
                alt="Executive preview"
                className="w-48 h-48 object-cover rounded-xl border"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="bg-green-700 text-white px-7 py-3 rounded-lg font-bold hover:bg-green-800 disabled:opacity-50"
          >
            {loading ? "Adding Executive..." : "ADD EXECUTIVE"}
          </button>
        </form>

        {message && (
          <p className="mt-5 font-semibold text-red-700 break-words">
            {message}
          </p>
        )}

        <div className="mt-12">
          <h2 className="text-2xl font-bold text-green-950 mb-6">
            Published Executives
          </h2>

          {executives.length === 0 ? (
            <p className="text-slate-600">
              No executives have been added yet.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {executives.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-xl shadow-sm overflow-hidden border"
                >
                  {item.display_image ? (
                    <img
                      src={item.display_image}
                      alt={item.full_name}
                      className="w-full h-64 object-cover"
                    />
                  ) : (
                    <div className="h-64 bg-green-100 flex items-center justify-center text-5xl font-bold text-green-800">
                      {item.full_name.charAt(0)}
                    </div>
                  )}

                  <div className="p-5">
                    <h3 className="text-lg font-bold">{item.full_name}</h3>

                    <p className="text-green-700 font-semibold mt-1">
                      {item.position}
                    </p>

                    <p className="text-slate-500 text-sm mt-1">
                      {item.academic_level}
                    </p>

                    <button
                      type="button"
                      onClick={() => deleteExecutive(item)}
                      className="mt-5 bg-red-600 text-white px-5 py-2 rounded-lg hover:bg-red-700"
                    >
                      Delete Executive
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
