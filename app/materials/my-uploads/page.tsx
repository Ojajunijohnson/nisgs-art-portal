"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell, { EmptyState } from "@/components/AppShell";
import { UploadIcon } from "@/components/icons";
import { FileBadge } from "@/components/materials";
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

const STATUS: Record<string, { label: string; className: string; note: string }> = {
  approved: {
    label: "Approved",
    className: "bg-brand-soft text-brand-ink",
    note: "Published. Other students can see this file.",
  },
  rejected: {
    label: "Rejected",
    className: "bg-danger-soft text-danger",
    note: "Not published. Contact an administrator if you need to know why.",
  },
  pending: {
    label: "Pending review",
    className: "bg-warning-soft text-warning",
    note: "Waiting for an admin to review it. You can still edit or delete it.",
  },
};

export default function MyUploads() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const [editing, setEditing] = useState<Material | null>(null);
  const [title, setTitle] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [description, setDescription] = useState("");
  const [curriculum, setCurriculum] = useState("Old Curriculum");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      const { data: userData } = await supabase.auth.getUser();

      if (!active) return;

      if (!userData.user) {
        window.location.replace("/login");
        return;
      }

      const { data, error } = await supabase
        .from("materials")
        .select("*")
        .eq("uploader_id", userData.user.id)
        .order("created_at", { ascending: false });

      if (!active) return;

      setUserId(userData.user.id);
      if (error) {
        setIsError(true);
        setMessage("Couldn't load your uploads. Please try again.");
      } else {
        setMaterials((data || []) as Material[]);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  function reload() {
    setLoading(true);
    setReloadKey((k) => k + 1);
  }

  function say(text: string, error = false) {
    setMessage(text);
    setIsError(error);
  }

  function startEditing(material: Material) {
    setEditing(material);
    setTitle(material.title);
    setCourseCode(material.course_code);
    setDescription(material.description || "");
    setCurriculum(material.curriculum);
    setNewFile(null);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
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
      const { error: uploadError } = await supabase.storage.from("materials").upload(newPath, newFile);

      if (uploadError) {
        say(uploadError.message, true);
        setSaving(false);
        return;
      }

      updatedFilePath = newPath;
      uploadedNewFile = true;
    }

    const { error } = await supabase
      .from("materials")
      .update({ title, course_code: courseCode, description, curriculum, file_path: updatedFilePath })
      .eq("id", editing.id)
      .eq("uploader_id", userId)
      .eq("status", "pending");

    if (error) {
      if (uploadedNewFile) await supabase.storage.from("materials").remove([updatedFilePath]);
      say(error.message, true);
      setSaving(false);
      return;
    }

    let note = "Your upload has been updated.";
    if (uploadedNewFile) {
      const { error: removeError } = await supabase.storage.from("materials").remove([editing.file_path]);
      if (removeError) note = "Details updated, but the old file could not be removed.";
    }

    setEditing(null);
    setNewFile(null);
    setSaving(false);
    say(note);
    reload();
  }

  async function deleteMaterial(material: Material) {
    if (!window.confirm(`Delete "${material.title}"? This can't be undone.`)) return;

    setMessage("");

    const { error: fileError } = await supabase.storage.from("materials").remove([material.file_path]);
    if (fileError) {
      say(fileError.message, true);
      return;
    }

    const { error } = await supabase
      .from("materials")
      .delete()
      .eq("id", material.id)
      .eq("uploader_id", userId)
      .eq("status", "pending");

    if (error) {
      say(error.message, true);
      return;
    }

    say("Upload deleted.");
    reload();
  }

  const counts = {
    total: materials.length,
    pending: materials.filter((m) => m.status === "pending").length,
    approved: materials.filter((m) => m.status === "approved").length,
  };

  return (
    <AppShell
      title="My uploads"
      subtitle="Track the files you've shared and their review status."
      back="/materials"
      actions={
        <Link href="/materials/upload" className="btn btn-primary">
          <UploadIcon size={18} /> Upload
        </Link>
      }
    >
      {message && (
        <p role="status" className={`notice mb-5 ${isError ? "notice-error" : "notice-success"}`}>
          {message}
        </p>
      )}

      {editing && (
        <form onSubmit={saveChanges} className="card mb-6 space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-bold">Edit upload</h2>

          <div>
            <label htmlFor="edit-title" className="field-label">Title</label>
            <input id="edit-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} required className="input" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-code" className="field-label">Course code</label>
              <input id="edit-code" type="text" value={courseCode} onChange={(e) => setCourseCode(e.target.value)} required className="input" />
            </div>
            <div>
              <label htmlFor="edit-curriculum" className="field-label">Curriculum</label>
              <select id="edit-curriculum" value={curriculum} onChange={(e) => setCurriculum(e.target.value)} className="input">
                <option>Old Curriculum</option>
                <option>New Curriculum</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="edit-description" className="field-label">Description</label>
            <textarea id="edit-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="input" />
          </div>

          <div>
            <label htmlFor="edit-file" className="field-label">Replace file (optional)</label>
            <input
              id="edit-file"
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
              onChange={(e) => setNewFile(e.target.files?.[0] || null)}
              className="input file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:font-semibold file:text-brand-ink"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? "Saving..." : "Save changes"}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="btn btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="mb-6 grid grid-cols-3 gap-3">
        {[
          { label: "Total", value: counts.total, className: "" },
          { label: "Pending", value: counts.pending, className: "text-warning" },
          { label: "Approved", value: counts.approved, className: "text-brand-ink" },
        ].map((stat) => (
          <div key={stat.label} className="card p-4">
            <p className="text-xs font-semibold text-muted sm:text-sm">{stat.label}</p>
            <p className={`mt-1 text-2xl font-extrabold sm:text-3xl ${stat.className}`}>{loading ? "–" : stat.value}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="skeleton h-28" />
          ))}
        </div>
      ) : materials.length === 0 ? (
        <EmptyState icon={<UploadIcon size={26} />} title="No uploads yet">
          Files you share will show up here with their review status.{" "}
          <Link href="/materials/upload" className="font-semibold text-brand-ink underline">
            Upload your first file
          </Link>
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {materials.map((material) => {
            const status = STATUS[material.status] ?? STATUS.pending;
            return (
              <div key={material.id} className="card p-4 sm:p-5">
                <div className="flex items-start gap-3.5">
                  <FileBadge path={material.file_path} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-bold leading-snug">{material.title}</h3>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${status.className}`}>{status.label}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {material.course_code} · {material.curriculum}
                    </p>
                    {material.description && <p className="mt-2 text-sm text-muted">{material.description}</p>}
                    <p className="mt-2 text-xs text-muted">{status.note}</p>
                  </div>
                </div>

                {material.status === "pending" && (
                  <div className="mt-4 flex gap-2">
                    <button onClick={() => startEditing(material)} className="btn btn-secondary px-4 py-2">
                      Edit
                    </button>
                    <button
                      onClick={() => deleteMaterial(material)}
                      className="btn px-4 py-2 text-danger hover:bg-danger-soft"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
