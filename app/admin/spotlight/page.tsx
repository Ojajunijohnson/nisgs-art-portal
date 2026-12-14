"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import AppShell, { EmptyState } from "@/components/AppShell";
import { StarIcon } from "@/components/icons";

type Spotlight = {
  id: number;
  title: string;
  body: string;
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

  function fetchSpotlights() {
    return supabase
      .from("spotlights")
      .select("*")
      .order("created_at", { ascending: false });
  }

  function showSpotlights({ data, error }: Awaited<ReturnType<typeof fetchSpotlights>>) {
    if (error) {
      setMessage("Unable to load spotlights: " + error.message);
      return;
    }

    setItems(data || []);
  }

  async function loadSpotlights() {
    showSpotlights(await fetchSpotlights());
  }

  useEffect(() => {
    let active = true;
    fetchSpotlights().then((result) => {
      if (active) showSpotlights(result);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

      const { error: uploadError } = await supabase.storage
        .from("spotlight-images")
        .upload(uploadedFilePath, file);

      if (uploadError) {
        throw new Error(
          "Image upload failed: " + uploadError.message
        );
      }

      const { data: imageData } = supabase.storage
        .from("spotlight-images")
        .getPublicUrl(uploadedFilePath);

      const { error: insertError } = await supabase
        .from("spotlights")
        .insert({
          title: title.trim(),
          body: description.trim(),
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

  const isSuccess = message.endsWith("successfully!");

  return (
    <AppShell
      title="Spotlight"
      subtitle="Share achievements, projects and announcements."
      back="/admin"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,400px)_1fr] lg:items-start">
        <form onSubmit={addSpotlight} className="card space-y-5 p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Publish a spotlight</h2>

          <div>
            <label htmlFor="spotlight-title" className="field-label">Title</label>
            <input
              id="spotlight-title"
              type="text"
              placeholder="Spotlight title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="input"
            />
          </div>

          <div>
            <label htmlFor="spotlight-body" className="field-label">Announcement</label>
            <textarea
              id="spotlight-body"
              placeholder="Write your announcement or highlight..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              rows={5}
              className="input"
            />
          </div>

          <div>
            <label htmlFor="spotlight-image" className="field-label">Picture</label>
            <input
              id="spotlight-image"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              required
              className="input file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:font-semibold file:text-brand-ink"
            />
            <p className="mt-1.5 text-sm text-muted">Maximum image size: 20MB.</p>
          </div>

          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt="Spotlight preview"
              className="aspect-video w-full rounded-2xl border border-line object-cover"
            />
          )}

          {message && (
            <p className={`notice break-words ${isSuccess ? "notice-success" : "notice-error"}`}>{message}</p>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary btn-block">
            {loading ? "Publishing..." : "Publish spotlight"}
          </button>
        </form>

        <section aria-labelledby="published-heading">
          <h2 id="published-heading" className="eyebrow mb-3">
            Published spotlights{items.length ? ` · ${items.length}` : ""}
          </h2>

          {items.length === 0 ? (
            <EmptyState icon={<StarIcon size={28} />} title="No spotlights yet">
              Spotlights you publish will appear here and on the public Spotlight page.
            </EmptyState>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((item) => (
                <article key={item.id} className="card flex flex-col overflow-hidden">
                  {item.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="aspect-video w-full object-cover"
                    />
                  )}

                  <div className="flex flex-1 flex-col p-4">
                    <p className="text-xs font-semibold text-muted">
                      {new Date(item.created_at).toLocaleDateString()}
                    </p>
                    <h3 className="mt-1 font-bold">{item.title}</h3>
                    <p className="mt-1.5 line-clamp-4 text-sm text-muted">{item.body}</p>

                    <button
                      type="button"
                      onClick={() => deleteSpotlight(item)}
                      className="btn mt-auto w-full border border-danger/40 py-2 text-danger hover:bg-danger-soft"
                      style={{ marginTop: "1rem" }}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
