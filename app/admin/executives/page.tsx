"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import AppShell, { EmptyState } from "@/components/AppShell";
import { UsersIcon } from "@/components/icons";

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


  const isSuccess = message.endsWith("successfully!");

  return (
    <AppShell
      title="Executives"
      subtitle="Add and manage NISGS ART executive profiles."
      back="/admin"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr] lg:items-start">
        <form onSubmit={addExecutive} className="card space-y-5 p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Add an executive</h2>

          <div>
            <label htmlFor="exec-name" className="field-label">Full name</label>
            <input
              id="exec-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input"
              placeholder="Enter full name"
              required
            />
          </div>

          <div>
            <label htmlFor="exec-position" className="field-label">Position</label>
            <input
              id="exec-position"
              type="text"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="input"
              placeholder="e.g. President, Secretary"
              required
            />
          </div>

          <div>
            <label htmlFor="exec-level" className="field-label">Academic level</label>
            <select
              id="exec-level"
              value={academicLevel}
              onChange={(e) => setAcademicLevel(e.target.value)}
              className="input"
            >
              <option>100 Level</option>
              <option>200 Level</option>
              <option>300 Level</option>
              <option>400 Level</option>
              <option>500 Level</option>
            </select>
          </div>

          <div>
            <label htmlFor="exec-photo" className="field-label">Picture</label>
            <input
              id="exec-photo"
              type="file"
              accept="image/*"
              onChange={(e) =>
                handleImageChange(e.target.files?.[0] || null)
              }
              className="input file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:font-semibold file:text-brand-ink"
            />
            <p className="mt-1.5 text-sm text-muted">Maximum image size: 20MB.</p>
          </div>

          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt="Executive preview"
              className="h-40 w-40 rounded-2xl border border-line object-cover"
            />
          )}

          {message && (
            <p className={`notice break-words ${isSuccess ? "notice-success" : "notice-error"}`}>{message}</p>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary btn-block">
            {loading ? "Adding executive..." : "Add executive"}
          </button>
        </form>

        <section aria-labelledby="published-heading">
          <h2 id="published-heading" className="eyebrow mb-3">
            Published executives{executives.length ? ` · ${executives.length}` : ""}
          </h2>

          {executives.length === 0 ? (
            <EmptyState icon={<UsersIcon size={28} />} title="No executives yet">
              Executives you add will appear here and on the public Executives page.
            </EmptyState>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {executives.map((item) => (
                <div key={item.id} className="card overflow-hidden">
                  {item.display_image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.display_image}
                      alt={item.full_name}
                      className="aspect-[4/3] w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center bg-brand-soft text-5xl font-extrabold text-brand-ink">
                      {item.full_name.charAt(0)}
                    </div>
                  )}

                  <div className="p-4">
                    <h3 className="font-bold">{item.full_name}</h3>
                    <p className="mt-0.5 text-sm font-semibold text-brand-ink">{item.position}</p>
                    <p className="mt-0.5 text-sm text-muted">{item.academic_level}</p>

                    <button
                      type="button"
                      onClick={() => deleteExecutive(item)}
                      className="btn mt-4 w-full border border-danger/40 py-2 text-danger hover:bg-danger-soft"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
