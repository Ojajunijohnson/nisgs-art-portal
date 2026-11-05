
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Spotlight = {
  id: number;
  title: string;
  description: string;
  image_url: string | null;
  created_at: string;
};

export default function ManageSpotlight() {
  const [items, setItems] = useState<Spotlight[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // Load published spotlights
  async function loadSpotlights() {
    const { data, error } = await supabase
      .from("spotlights")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("Unable to load spotlights: " + error.message);
      return;
    }

    setItems(data || []);
  }

  useEffect(() => {
    loadSpotlights();
  }, []);

  // Select and validate image
  function handleImageChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile = e.target.files?.[0];

    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      setFile(null);
      setPreview("");
      e.target.value = "";
      setMessage("Please select a valid image file.");
      return;
    }

    if (selectedFile.size > 20 * 1024 * 1024) {
      setFile(null);
      setPreview("");
      e.target.value = "";
      setMessage("Image must not exceed 20MB.");
      return;
    }

    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
    setMessage("");
  }

  // Publish spotlight
  async function addSpotlight(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (!file) {
      setMessage("Please select a picture.");
      return;
    }

    setLoading(true);
    setMessage("");

    let uploadedFilePath = "";

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        throw new Error("Please log in again.");
      }

      uploadedFilePath =
        `${userData.user.id}/${Date.now()}-${file.name}`;

      // Upload image
      const { error: uploadError } = await supabase.storage
        .from("spotlight-images")
        .upload(uploadedFilePath, file);

      if (uploadError) {
        throw new Error(
          "Image upload failed: " + uploadError.message
        );
      }

      // Get public image URL
      const { data: imageData } = supabase.storage
        .from("spotlight-images")
        .getPublicUrl(uploadedFilePath);

      // Save spotlight details
      const { error: insertError } = await supabase
        .from("spotlights")
        .insert({
          title,
          description,
          image_url: imageData.publicUrl,
        });

      if (insertError) {
        throw new Error(
          "Could not publish spotlight: " + insertError.message
        );
      }

      setMessage("Spotlight published successfully!");

      setTitle("");
      setDescription("");
      setFile(null);
      setPreview("");

      const imageInput = document.getElementById(
        "spotlight-image"
      ) as HTMLInputElement | null;

      if (imageInput) {
        imageInput.value = "";
      }

      await loadSpotlights();

    } catch (error) {
      // Remove uploaded image if publishing failed
      if (uploadedFilePath) {
        await supabase.storage
          .from("spotlight-images")
          .remove([uploadedFilePath]);
      }

      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );

    } finally {
      setLoading(false);
    }
  }

  // Delete spotlight
  async function deleteSpotlight(item: Spotlight) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this spotlight?"
    );

    if (!confirmed) return;

    try {
      if (item.image_url) {
        const marker =
          "/storage/v1/object/public/spotlight-images/";

        const index = item.image_url.indexOf(marker);

        if (index !== -1) {
          const filePath = decodeURIComponent(
            item.image_url.substring(index + marker.length)
          );

          const { error: fileError } = await supabase.storage
            .from("spotlight-images")
            .remove([filePath]);

          if (fileError) {
            throw new Error(
              "Image deletion failed: " + fileError.message
            );
          }
        }
      }

      const { error } = await supabase
        .from("spotlights")
        .delete()
        .eq("id", item.id);

      if (error) {
        throw new Error(error.message);
      }

      setMessage("Spotlight deleted successfully!");

      await loadSpotlights();

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to delete spotlight."
      );
    }
  }

  return (
    <main className="min-h-screen bg-gray-100">

      {/* Header */}
      <header className="bg-green-950 text-white p-6">
        <h1 className="text-2xl font-bold">
          Spotlight Management
        </h1>

        <p className="text-green-200">
          Share achievements, projects and announcements.
        </p>
      </header>

      <section className="max-w-5xl mx-auto p-6">

        {/* Publish Form */}
        <form
          onSubmit={addSpotlight}
          className="bg-white p-6 rounded-xl shadow space-y-4"
        >
          <h2 className="text-xl font-bold text-gray-900">
            Publish New Spotlight
          </h2>

          <input
            type="text"
            placeholder="Spotlight Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full border p-3 rounded-lg text-gray-900"
          />

          <textarea
            placeholder="Write your announcement or highlight..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={5}
            className="w-full border p-3 rounded-lg text-gray-900"
          />

          {/* Image Upload */}
          <div>
            <label className="block font-semibold text-gray-800 mb-2">
              Upload Spotlight Picture
            </label>

            <input
              id="spotlight-image"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              required
              className="w-full border p-3 rounded-lg text-gray-900"
            />

            <p className="text-sm text-gray-500 mt-1">
              Maximum image size: 20MB.
            </p>
          </div>

          {/* Image Preview */}
          {preview && (
            <div>
              <p className="font-semibold text-gray-800 mb-2">
                Image Preview
              </p>

              <img
                src={preview}
                alt="Spotlight preview"
                className="w-full max-w-md h-64 object-cover rounded-xl"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="bg-green-900 text-white px-6 py-3 rounded-lg font-semibold disabled:opacity-50"
          >
            {loading ? "Publishing..." : "Publish Spotlight"}
          </button>
        </form>

        {/* Messages */}
        {message && (
          <p className="mt-4 text-green-800 font-medium">
            {message}
          </p>
        )}

        {/* Published Spotlights */}
        <div className="bg-white p-6 rounded-xl shadow mt-8">

          <h2 className="text-xl font-bold text-gray-900 mb-4">
            Published Spotlights ({items.length})
          </h2>

          {items.length === 0 ? (
            <p className="text-gray-600">
              No spotlights published yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {items.map((item) => (
                <div
                  key={item.id}
                  className="border rounded-xl overflow-hidden"
                >

                  {item.image_url && (
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-full h-56 object-cover"
                    />
                  )}

                  <div className="p-4">

                    <h3 className="font-bold text-lg text-gray-900">
                      {item.title}
                    </h3>

                    <p className="text-gray-600 mt-2">
                      {item.description}
                    </p>

                    <p className="text-gray-400 text-sm mt-3">
                      {new Date(
                        item.created_at
                      ).toLocaleDateString()}
                    </p>

                    <button
                      type="button"
                      onClick={() => deleteSpotlight(item)}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg mt-4"
                    >
                      Delete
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
