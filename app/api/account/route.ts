import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { deleteObjects } from "@/lib/b2";

function getClients() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceKey) {
    throw new Error("Supabase environment variables are missing.");
  }

  const options = { auth: { persistSession: false, autoRefreshToken: false } };

  return {
    authClient: createClient(supabaseUrl, anonKey, options),
    adminClient: createClient(supabaseUrl, serviceKey, options),
  };
}

// DELETE: permanently delete the signed-in user's own account.
// Approved materials stay available to other students but are no longer
// linked to the account; pending and rejected uploads are deleted with it.
export async function DELETE(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
    }

    const { authClient, adminClient } = getClients();

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(authHeader.slice(7));

    if (authError || !user) {
      return NextResponse.json(
        { error: "Your login session is invalid. Please log in again." },
        { status: 401 }
      );
    }

    const { data: profile } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role === "admin") {
      return NextResponse.json(
        {
          error:
            "Administrator accounts can't be deleted here. Ask another administrator to remove your admin role first.",
        },
        { status: 403 }
      );
    }

    // 1. Uploads that were never approved are deleted, files included.
    const { data: unapproved, error: listError } = await adminClient
      .from("materials")
      .select("id, file_path")
      .eq("uploader_id", user.id)
      .neq("status", "approved");

    if (listError) throw new Error("Could not read your uploads: " + listError.message);

    if (unapproved && unapproved.length > 0) {
      const paths = unapproved.map((m) => m.file_path).filter(Boolean);

      if (paths.length > 0) {
        // Files may be in Backblaze, Supabase or both, so clear both.
        if (process.env.NEXT_PUBLIC_FILE_STORAGE === "b2") {
          const failed = await deleteObjects(paths).catch(() => paths);
          if (failed.length) console.error("Account delete: Backblaze cleanup failed for", failed.length, "files");
        }
        const { error: storageError } = await adminClient.storage.from("materials").remove(paths);
        if (storageError) console.error("Account delete: storage cleanup failed:", storageError);
      }

      const { error: deleteMaterialsError } = await adminClient
        .from("materials")
        .delete()
        .in(
          "id",
          unapproved.map((m) => m.id)
        );

      if (deleteMaterialsError) {
        throw new Error("Could not delete your uploads: " + deleteMaterialsError.message);
      }
    }

    // 2. Approved uploads stay for other students, unlinked from the account.
    const { error: unlinkError } = await adminClient
      .from("materials")
      .update({ uploader_id: null })
      .eq("uploader_id", user.id);

    if (unlinkError) throw new Error("Could not update your uploads: " + unlinkError.message);

    // 3. Profile, then the sign-in account itself.
    const { error: profileError } = await adminClient.from("profiles").delete().eq("id", user.id);

    if (profileError) throw new Error("Could not delete your profile: " + profileError.message);

    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(user.id);

    if (deleteUserError) {
      throw new Error("Could not delete your sign-in account: " + deleteUserError.message);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Account delete failure:", error);

    return NextResponse.json(
      {
        error:
          (error instanceof Error ? error.message : "Something went wrong.") +
          " If this keeps happening, email nisgsart@gmail.com.",
      },
      { status: 500 }
    );
  }
}
