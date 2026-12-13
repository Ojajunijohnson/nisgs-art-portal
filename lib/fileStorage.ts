import { supabase } from "@/lib/supabase";

// One place for every material-file operation in the browser.
// Without NEXT_PUBLIC_FILE_STORAGE, files live in Supabase Storage.
// With NEXT_PUBLIC_FILE_STORAGE=b2, everything goes through /api/files: new
// uploads go to Backblaze B2, and files open from B2 if they've been copied
// there, otherwise from Supabase. Deletes remove a file from both.

export const USE_B2 = process.env.NEXT_PUBLIC_FILE_STORAGE === "b2";

type Result<T = null> = { data: T; error: string | null };

async function filesApi<T>(body: Record<string, unknown>): Promise<Result<T | null>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { data: null, error: "Please log in again." };

  try {
    const res = await fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { data: null, error: json.error || "Something went wrong. Please try again." };
    return { data: json as T, error: null };
  } catch {
    return { data: null, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

/** A short-lived link to open a material file. */
export async function materialFileUrl(path: string): Promise<Result<string | null>> {
  if (USE_B2) {
    const { data, error } = await filesApi<{ url: string }>({ action: "download", path });
    return { data: data?.url ?? null, error };
  }
  const { data, error } = await supabase.storage.from("materials").createSignedUrl(path, 3600);
  return { data: data?.signedUrl ?? null, error: error ? error.message : null };
}

/** Uploads a material file to `path`. */
export async function uploadMaterialFile(path: string, file: File): Promise<Result> {
  if (USE_B2) {
    const { data, error } = await filesApi<{ url: string }>({ action: "upload", path, size: file.size });
    if (error || !data) return { data: null, error: error || "Upload failed." };
    try {
      const res = await fetch(data.url, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      });
      if (!res.ok) return { data: null, error: `Upload failed (${res.status}). Please try again.` };
      return { data: null, error: null };
    } catch {
      return { data: null, error: "Upload failed. Check your connection and try again." };
    }
  }
  const { error } = await supabase.storage.from("materials").upload(path, file);
  return { data: null, error: error ? error.message : null };
}

/** Deletes material files. */
export async function removeMaterialFiles(paths: string[]): Promise<Result> {
  if (USE_B2) {
    const { error } = await filesApi({ action: "delete", paths });
    return { data: null, error };
  }
  const { error } = await supabase.storage.from("materials").remove(paths);
  return { data: null, error: error ? error.message : null };
}
