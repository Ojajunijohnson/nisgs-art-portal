
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const { image_path } = await request.json();

    if (!image_path || typeof image_path !== "string") {
      return NextResponse.json(
        { error: "Image path is required." },
        { status: 400 }
      );
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Only generate links for images currently used by an executive.
    const { data: executive, error: lookupError } = await supabaseAdmin
      .from("executives")
      .select("id")
      .eq("image_url", image_path)
      .maybeSingle();

    if (lookupError || !executive) {
      return NextResponse.json(
        { error: "Executive image not found." },
        { status: 404 }
      );
    }

    const { data, error } = await supabaseAdmin.storage
      .from("executive-images")
      .createSignedUrl(image_path, 3600);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { error: "Unable to generate image link." },
        { status: 500 }
      );
    }

    return NextResponse.json({ signedUrl: data.signedUrl });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}
