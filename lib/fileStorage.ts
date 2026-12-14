import { supabase } from "@/lib/supabase";

// One place for every material-file operation in the browser.
//
// New uploads go to Supabase Storage (bucket "materials"). It has no daily
// download cap, so one busy day can't block materials the way Backblaze's
// free daily limit did in December 2026.
//
// Opening and deleting go through /api/files, because a file may be in one of
// three places: Google Drive (Drive imports open there), Supabase Storage, or
// Backblaze B2 (older uploads and the Drive imports' stored copies).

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
  const { data, error } = await filesApi<{ url: string }>({ action: "download", path });
  return { data: data?.url ?? null, error };
}

/** Uploads a material file to `path` in Supabase Storage. */
export async function uploadMaterialFile(path: string, file: File): Promise<Result> {
  const { error } = await supabase.storage.from("materials").upload(path, file);
  return { data: null, error: error ? error.message : null };
}

/** Deletes material files wherever they are kept. */
export async function removeMaterialFiles(paths: string[]): Promise<Result> {
  const { error } = await filesApi({ action: "delete", paths });
  return { data: null, error };
}
