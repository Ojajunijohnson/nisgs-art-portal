// Digital Asset Links for the Android (Trusted Web Activity) app.
// Without this file the Android app shows a browser address bar at the top.
// Set in Vercel → Settings → Environment Variables:
//   ANDROID_PACKAGE_NAME          e.g. app.vercel.nisgs_art_portal.twa
//   ANDROID_SHA256_FINGERPRINTS   comma-separated SHA-256 signing fingerprints
//                                 (your upload key AND the Play App Signing key)
export async function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME;
  const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);

  const body =
    packageName && fingerprints.length
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: {
              namespace: "android_app",
              package_name: packageName,
              sha256_cert_fingerprints: fingerprints,
            },
          },
        ]
      : [];

  return Response.json(body);
}
