import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Admin-only course edits. Runs on the server with the service key, so it
// works whatever row rules are set on the "courses" table.

const MAX_NAME = 150;

// PATCH { id, course_name }: rename a course folder.
export async function PATCH(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return NextResponse.json({ error: "Supabase environment variables are missing." }, { status: 500 });
    }

    // Only admins may rename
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

    const body = (await request.json().catch(() => ({}))) as { id?: unknown; course_name?: unknown };
    const id = typeof body.id === "string" || typeof body.id === "number" ? String(body.id) : "";
    const name = typeof body.course_name === "string" ? body.course_name.replace(/\s+/g, " ").trim() : "";
    if (!id) {
      return NextResponse.json({ error: "Missing course." }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ error: "Enter a course title." }, { status: 400 });
    }
    if (name.length > MAX_NAME) {
      return NextResponse.json({ error: `Keep the title under ${MAX_NAME} characters.` }, { status: 400 });
    }

    const { data, error } = await adminClient
      .from("courses")
      .update({ course_name: name })
      .eq("id", id)
      .select("id, course_name")
      .maybeSingle();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "That course no longer exists. Refresh the page." }, { status: 404 });
    }
    return NextResponse.json({ course: data });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
