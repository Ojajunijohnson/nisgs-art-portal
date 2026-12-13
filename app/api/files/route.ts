import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { deleteObjects, objectExists, presignedUrl } from "@/lib/b2";

// Gatekeeper for material files kept in Backblaze B2. The browser never holds
// B2 keys: it asks here, and gets a short-lived link only if the same rules the
// database uses allow it.
//
// POST { action: "download", path }               -> { url }
// POST { action: "upload", path, size }           -> { url }  (then PUT the file to url)
// POST { action: "delete", paths: string[] }      -> { ok: true }

const MAX_SIZE = 50 * 1024 * 1024;
const LINK_SECONDS = 3600;

type Body = { action?: string; path?: string; paths?: string[]; size?: number };

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !anonKey || !serviceKey) return fail("Server settings are missing.", 500);

    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) return fail("Please log in again.", 401);
    const token = authHeader.slice(7);

    const opts = { auth: { persistSession: false, autoRefreshToken: false } };
    // Acts as the signed-in user, so the database's own security rules apply.
    const userClient = createClient(supabaseUrl, anonKey, {
      ...opts,
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const adminClient = createClient(supabaseUrl, serviceKey, opts);

    const {
      data: { user },
    } = await userClient.auth.getUser(token);
    if (!user) return fail("Please log in again.", 401);

    const { data: profile } = await adminClient
      .from("profiles")
      .select("role, verification_status")
      .eq("id", user.id)
      .maybeSingle();
    const isAdmin = profile?.role === "admin";
    const isVerified = isAdmin || profile?.verification_status === "verified";
    if (!isVerified) return fail("Only verified students can use materials.", 403);

    const body = (await request.json()) as Body;
    const ownFolder = (path: string) => path.startsWith(`${user.id}/`) && !path.includes("..");

    if (body.action === "download") {
      if (!body.path) return fail("Missing file.", 400);
      // Readable only if the database lets this user see the material
      // (approved, their own upload, or they're an admin).
      const { data: rows } = await userClient.from("materials").select("id").eq("file_path", body.path).limit(1);
      if (!rows?.length) return fail("This file couldn't be found.", 404);

      // New uploads and copied files are in Backblaze; anything not copied
      // yet is still in Supabase Storage.
      if (await objectExists(body.path)) {
        return NextResponse.json({ url: await presignedUrl(body.path, "GET", LINK_SECONDS) });
      }
      const { data: signed, error: signError } = await adminClient.storage
        .from("materials")
        .createSignedUrl(body.path, LINK_SECONDS);
      if (signError || !signed?.signedUrl) return fail("This file couldn't be found.", 404);
      return NextResponse.json({ url: signed.signedUrl });
    }

    if (body.action === "upload") {
      if (!body.path) return fail("Missing file.", 400);
      if (!ownFolder(body.path)) return fail("You can only upload to your own folder.", 403);
      if (!body.size || body.size > MAX_SIZE) return fail("File size must not exceed 50MB.", 413);
      // Never let an upload overwrite a file that's already published.
      const { data: existing } = await adminClient.from("materials").select("id").eq("file_path", body.path).limit(1);
      if (existing?.length) return fail("A file with this name already exists. Please try again.", 409);
      return NextResponse.json({ url: await presignedUrl(body.path, "PUT", 15 * 60) });
    }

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

      // A file may be in Backblaze, Supabase, or both (if copied): remove it everywhere.
      const failed = await deleteObjects(paths);
      if (failed.length) return fail("Some files could not be deleted. Please try again.", 502);
      const { error: sbError } = await adminClient.storage.from("materials").remove(paths);
      if (sbError) console.error("Files API: Supabase copy not removed:", sbError.message);
      return NextResponse.json({ ok: true });
    }

    return fail("Unknown action.", 400);
  } catch (error) {
    console.error("Files API error:", error);
    return fail(error instanceof Error ? error.message : "Something went wrong.", 500);
  }
}
