
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { fetchAllRows } from "@/lib/fetchAll";

function getClients() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceKey) {
    throw new Error("Supabase environment variables are missing.");
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return { authClient, adminClient };
}

async function verifyAdmin(request: Request) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return { error: "You must be logged in.", status: 401 };
  }

  const token = authHeader.slice(7);
  const { authClient, adminClient } = getClients();

  const {
    data: { user },
    error: authError,
  } = await authClient.auth.getUser(token);

  if (authError || !user) {
    return {
      error: "Your login session is invalid. Please log in again.",
      status: 401,
    };
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "admin") {
    return { error: "Admin access required.", status: 403 };
  }

  return { user, adminClient };
}

// GET: Fetch registered users
export async function GET(request: Request) {
  try {
    const result = await verifyAdmin(request);

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    const { adminClient } = result;
    const { data, error } = await fetchAllRows((from, to) =>
      adminClient
        .from("profiles")
        .select(
          "id, full_name, matric_number, academic_level, role, verification_status"
        )
        .order("full_name", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    );

    if (error) {
      console.error("Manage Admins GET error:", error);

      return NextResponse.json(
        { error: "Unable to retrieve users: " + error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ users: data ?? [] });
  } catch (error) {
    console.error("Manage Admins GET failure:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong.",
      },
      { status: 500 }
    );
  }
}

// POST: Promote or demote an administrator
export async function POST(request: Request) {
  try {
    const result = await verifyAdmin(request);

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    let body: { userId?: string; action?: string };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const { userId, action } = body;

    if (
      typeof userId !== "string" ||
      !userId.trim() ||
      !["promote", "demote"].includes(action ?? "")
    ) {
      return NextResponse.json(
        { error: "Invalid user ID or action." },
        { status: 400 }
      );
    }

    if (userId === result.user.id) {
      return NextResponse.json(
        { error: "You cannot change your own admin role." },
        { status: 400 }
      );
    }

    const { data: targetUser, error: targetError } =
      await result.adminClient
        .from("profiles")
        .select("id, role")
        .eq("id", userId)
        .maybeSingle();

    if (targetError || !targetUser) {
      return NextResponse.json(
        { error: "User not found." },
        { status: 404 }
      );
    }

    const newRole = action === "promote" ? "admin" : "student";

    const { error: updateError } = await result.adminClient
      .from("profiles")
      .update({ role: newRole })
      .eq("id", userId);

    if (updateError) {
      console.error("Manage Admins update error:", updateError);

      return NextResponse.json(
        { error: updateError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        action === "promote"
          ? "User has been made an administrator."
          : "Administrator privileges have been removed.",
    });
  } catch (error) {
    console.error("Manage Admins POST failure:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong.",
      },
      { status: 500 }
    );
  }
}
