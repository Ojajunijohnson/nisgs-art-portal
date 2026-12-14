import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { deleteObjects, presignedUrl } from "@/lib/b2";

// Gatekeeper for material files. A file is in Google Drive (Drive imports),
// Supabase Storage (uploads since Dec 2026) or Backblaze B2 (older uploads).
// The browser never holds the storage keys: it asks here, and gets a
// short-lived link only if the same rules the database uses allow it.
//
// POST { action: "download", path }               -> { url }
// POST { action: "delete", paths: string[] }      -> { ok: true }
//
// New uploads go straight from the browser to Supabase Storage (lib/fileStorage.ts).

const LINK_SECONDS = 3600;

type Body = { action?: string; path?: string; paths?: string[] };

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !anonKey) return fail("Server settings are missing.", 500);

    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) return fail("Please log in again.", 401);
    const token = authHeader.slice(7);

    const opts = { auth: { persistSession: false, autoRefreshToken: false } };
    // Acts as the signed-in user, so the database's own security rules apply.
    const userClient = createClient(supabaseUrl, anonKey, {
      ...opts,
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const {
      data: { user },
    } = await userClient.auth.getUser(token);
    if (!user) return fail("Please log in again.", 401);

    const body = (await request.json()) as Body;

    // Opening a file needs only the user's own access: the database shows a
    // material row only to verified students (approved or own) and admins.
    if (body.action === "download") {
      if (!body.path) return fail("Missing file.", 400);
      const { data: rows } = await userClient.from("materials").select("id").eq("file_path", body.path).limit(1);
      if (!rows?.length) return fail("This file couldn't be found.", 404);

      // Files imported from Google Drive are still public on Drive, so they open
      // there. This keeps Backblaze's free daily download and transaction caps
      // for student uploads.
      const driveId = body.path.match(/(?:^|\/)drive-import\/([A-Za-z0-9_-]+?)__/)?.[1];
      if (driveId) return NextResponse.json({ url: `https://drive.google.com/file/d/${driveId}/view` });

      // Uploads are in Supabase Storage. The row check above is the permission
      // check, so the link is signed with the server key.
      if (serviceKey) {
        const storage = createClient(supabaseUrl, serviceKey, opts).storage.from("materials");
        const { data: signed } = await storage.createSignedUrl(body.path, LINK_SECONDS);
        if (signed?.signedUrl) return NextResponse.json({ url: signed.signedUrl });
      }

      // Not in Supabase: an older upload kept in Backblaze. Signing a link is
      // local, so this costs no B2 transaction.
      return NextResponse.json({ url: await presignedUrl(body.path, "GET", LINK_SECONDS) });
    }

    if (!serviceKey) return fail("Server settings are missing.", 500);
    const adminClient = createClient(supabaseUrl, serviceKey, opts);

    const { data: profile } = await adminClient
      .from("profiles")
      .select("role, verification_status")
      .eq("id", user.id)
      .maybeSingle();
    const isAdmin = profile?.role === "admin";
    const isVerified = isAdmin || profile?.verification_status === "verified";
    if (!isVerified) return fail("Only verified students can use materials.", 403);

    const ownFolder = (path: string) => path.startsWith(`${user.id}/`) && !path.includes("..");

    if (body.action === "delete") {
      const paths = (body.paths ?? []).filter(Boolean);
      if (!paths.length) return NextResponse.json({ ok: true });

      if (!isAdmin) {
        // Students may delete only files in their own folder that aren't part
        // of an approved (or someone else's) material.
        const { data: rows } = await adminClient
          .from("materials")
          .select("file_path, uploader_id, status")
          .in("file_path", paths);
        for (const path of paths) {
          if (!ownFolder(path)) return fail("You can only delete your own files.", 403);
          const row = rows?.find((r) => r.file_path === path);
          if (row && (row.uploader_id !== user.id || row.status !== "pending")) {
            return fail("Only pending uploads can be deleted.", 403);
          }
        }
      }

      // A file may be in Supabase, Backblaze, or both (if copied): remove it everywhere.
      const { error: sbError } = await adminClient.storage.from("materials").remove(paths);
      if (sbError) return fail("Some files could not be deleted. Please try again.", 502);
      const failed = await deleteObjects(paths).catch((e) => {
        console.error("Files API: Backblaze delete failed:", e);
        return paths;
      });
      if (failed.length) console.error("Files API: Backblaze copies not removed:", failed);
      return NextResponse.json({ ok: true });
    }

    return fail("Unknown action.", 400);
  } catch (error) {
    console.error("Files API error:", error);
    return fail(error instanceof Error ? error.message : "Something went wrong.", 500);
  }
}
