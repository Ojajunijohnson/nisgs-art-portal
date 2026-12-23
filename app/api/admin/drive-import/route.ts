import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { deleteObjects, putObject } from "@/lib/b2";

const USE_B2 = process.env.NEXT_PUBLIC_FILE_STORAGE === "b2";

// Big files (up to 50MB) need time to download from Drive and upload again.
export const maxDuration = 60;

// Errors come back with `retry: true` only when waiting may help (Google or
// storage busy). Anything else fails at once so the import keeps moving.
const RETRYABLE_DRIVE_REASONS = ["rateLimitExceeded", "userRateLimitExceeded", "backendError", "internalError"];

// Server-side import of ONE Google Drive file into the portal.
// The server (not the admin's browser) downloads the file from Drive,
// uploads it to the "materials" bucket and publishes it under its course.


const MAX_SIZE = 50 * 1024 * 1024;
const SITE_URL = "https://nisgs-art-portal.vercel.app/";

const EXPORTS: Record<string, { mime: string; ext: string }> = {
  "application/vnd.google-apps.document": { mime: "application/pdf", ext: "pdf" },
  "application/vnd.google-apps.presentation": { mime: "application/pdf", ext: "pdf" },
  "application/vnd.google-apps.spreadsheet": {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ext: "xlsx",
  },
};

type Body = {
  apiKey: string;
  driveId: string;
  name: string;
  mimeType: string;
  title: string;
  description: string;
  courseId: string;
  courseCode: string;
  curriculum: string;
};

function safeFileName(name: string) {
  return name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/_+/g, "_").slice(0, 120);
}

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return NextResponse.json({ error: "Supabase environment variables are missing." }, { status: 500 });
    }

    // 1. Only admins may import
    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
    }
    const opts = { auth: { persistSession: false, autoRefreshToken: false } };
    const authClient = createClient(supabaseUrl, anonKey, opts);
    const adminClient = createClient(supabaseUrl, serviceKey, opts);

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(authHeader.slice(7));
    if (authError || !user) {
      return NextResponse.json({ error: "Login session expired. Please log in again." }, { status: 401 });
    }
    const { data: profile } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = (await request.json()) as Body;
    if (!body.driveId || !body.apiKey || !body.courseId) {
      return NextResponse.json({ error: "Missing file details." }, { status: 400 });
    }

    // 2. Skip if already imported (safe to call twice)
    const { data: existing } = await adminClient
      .from("materials")
      .select("id")
      .like("file_path", `%drive-import/${body.driveId}__%`)
      .limit(1);
    if (existing && existing.length) {
      return NextResponse.json({ ok: true, skipped: "already imported" });
    }

    // 3. Download from Google Drive
    const exp = EXPORTS[body.mimeType];
    const driveUrl = exp
      ? `https://www.googleapis.com/drive/v3/files/${body.driveId}/export?mimeType=${encodeURIComponent(exp.mime)}&key=${body.apiKey}`
      : `https://www.googleapis.com/drive/v3/files/${body.driveId}?alt=media&supportsAllDrives=true&key=${body.apiKey}`;

    const driveRes = await fetch(driveUrl, { headers: { Referer: SITE_URL } });
    if (!driveRes.ok) {
      const text = await driveRes.text().catch(() => "");
      let msg = `Google Drive returned ${driveRes.status}`;
      let reason = "";
      try {
        const err = JSON.parse(text)?.error;
        msg = err?.message || msg;
        reason = err?.errors?.[0]?.reason || "";
      } catch {}
      if (driveRes.status === 404) {
        msg = "Google Drive can't find this file, or it isn't shared \"Anyone with the link\".";
      } else if (reason === "downloadQuotaExceeded") {
        msg = "Google has paused downloads of this file for today (too many downloads). Try it again tomorrow.";
      }
      // Busy/rate limited: tell the browser to wait and retry
      const retry =
        driveRes.status === 429 || driveRes.status >= 500 || RETRYABLE_DRIVE_REASONS.includes(reason);
      return NextResponse.json({ error: msg, retry }, { status: retry ? 502 : 422 });
    }
    const buffer = Buffer.from(await driveRes.arrayBuffer());
    if (buffer.length > MAX_SIZE) {
      return NextResponse.json({ error: "Larger than 50MB" }, { status: 413 });
    }

    // 4. Upload to storage
    const fileName = exp ? `${body.name}.${exp.ext}` : body.name;
    const filePath = `${user.id}/drive-import/${body.driveId}__${safeFileName(fileName)}`;
    const contentType = exp ? exp.mime : body.mimeType || "application/octet-stream";

    if (USE_B2) {
      try {
        await putObject(filePath, buffer, contentType);
      } catch (e) {
        // Retry only when Backblaze is busy or unreachable; a refused upload won't fix itself.
        const status = Number((e as { status?: number })?.status) || 0;
        const retry = !status || status === 429 || status >= 500;
        return NextResponse.json(
          { error: "Storage: " + (e instanceof Error ? e.message : "upload failed"), retry },
          { status: retry ? 500 : 422 }
        );
      }
    } else {
      const { error: upErr } = await adminClient.storage
        .from("materials")
        .upload(filePath, buffer, { upsert: true, contentType });
      if (upErr) {
        // Size limits, file-type rules and a full storage plan won't fix themselves: fail now.
        const status = Number((upErr as { status?: number }).status) || 0;
        const retry = !status || status === 429 || status >= 500;
        return NextResponse.json({ error: "Storage: " + upErr.message, retry }, { status: retry ? 500 : 422 });
      }
    }

    // 5. Publish under its course
    const { error: insErr } = await adminClient.from("materials").insert({
      title: body.title,
      course_code: body.courseCode,
      course_id: body.courseId,
      curriculum: body.curriculum,
      description: body.description,
      file_path: filePath,
      uploader_id: user.id,
      status: "approved",
    });
    if (insErr) {
      if (USE_B2) await deleteObjects([filePath]).catch(() => {});
      else await adminClient.storage.from("materials").remove([filePath]);
      return NextResponse.json({ error: "Database: " + insErr.message }, { status: 422 });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Server error", retry: true },
      { status: 500 }
    );
  }
}
