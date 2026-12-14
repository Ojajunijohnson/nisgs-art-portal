// Copies uploaded materials that exist only in Backblaze B2 into Supabase
// Storage ("materials" bucket), at the same path, so they no longer depend on
// Backblaze's free daily download cap. Drive imports are skipped: they open
// from Google Drive.
//
//   node scripts/copy-b2-uploads-to-supabase.mjs          dry run: list what would be copied
//   node scripts/copy-b2-uploads-to-supabase.mjs --copy   copy them
//
// Each copied file costs one B2 download (Class B transaction). Files already
// in Supabase are skipped. Nothing is deleted from B2.
// Reads settings from .env.local (Supabase service key and the four B2_ values).

import { readFileSync } from "node:fs";
import { AwsClient } from "aws4fetch";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => {
      const [k, ...v] = l.split("=");
      return [k.trim(), v.join("=").trim().replace(/^["']|["']$/g, "")];
    })
);

for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "B2_KEY_ID", "B2_APPLICATION_KEY", "B2_BUCKET", "B2_ENDPOINT"]) {
  if (!env[name]) {
    console.error(`Missing ${name} in .env.local`);
    process.exit(1);
  }
}

const COPY = process.argv.includes("--copy");
const sbUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const sbHeaders = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
const endpoint = env.B2_ENDPOINT.replace(/^https?:\/\//, "").replace(/\/+$/, "");
const b2 = new AwsClient({
  accessKeyId: env.B2_KEY_ID,
  secretAccessKey: env.B2_APPLICATION_KEY,
  service: "s3",
  region: endpoint.split(".")[1] || "us-east-1",
});
const encodeKey = (key) => key.split("/").map(encodeURIComponent).join("/");
const isDriveImport = (path) => /(?:^|\/)drive-import\/[A-Za-z0-9_-]+?__/.test(path);

// Every material row (paged), then the ones that aren't Drive imports.
const rows = [];
for (let from = 0; ; from += 1000) {
  const res = await fetch(`${sbUrl}/rest/v1/materials?select=id,title,file_path&order=id`, {
    headers: { ...sbHeaders, Range: `${from}-${from + 999}` },
  });
  const page = await res.json();
  if (!Array.isArray(page)) throw new Error("Could not read materials: " + JSON.stringify(page));
  rows.push(...page);
  if (page.length < 1000) break;
}
const uploads = rows.filter((r) => r.file_path && !isDriveImport(r.file_path));
console.log(`${rows.length} materials; ${uploads.length} are uploads (not Drive imports).`);

let copied = 0, skipped = 0, failed = 0;
for (const { title, file_path: path } of uploads) {
  // Already in Supabase? (Supabase calls cost nothing against Backblaze's cap.)
  const head = await fetch(`${sbUrl}/storage/v1/object/info/materials/${encodeKey(path)}`, { headers: sbHeaders });
  if (head.ok) {
    console.log(`  already in Supabase: ${title}`);
    skipped++;
    continue;
  }
  if (!COPY) {
    console.log(`  would copy: ${title}  (${path})`);
    continue;
  }

  const get = await b2.fetch(`https://${endpoint}/${env.B2_BUCKET}/${encodeKey(path)}`);
  if (!get.ok) {
    console.log(`  FAILED to download from Backblaze (${get.status}): ${title}\n    ${(await get.text()).slice(0, 200)}`);
    failed++;
    continue;
  }
  const body = await get.arrayBuffer();
  const put = await fetch(`${sbUrl}/storage/v1/object/materials/${encodeKey(path)}`, {
    method: "POST",
    headers: { ...sbHeaders, "Content-Type": get.headers.get("content-type") || "application/octet-stream" },
    body,
  });
  if (!put.ok) {
    console.log(`  FAILED to upload to Supabase (${put.status}): ${title}\n    ${(await put.text()).slice(0, 200)}`);
    failed++;
    continue;
  }
  console.log(`  copied (${(body.byteLength / 1024 / 1024).toFixed(1)} MB): ${title}`);
  copied++;
}

console.log(COPY ? `\nDone: ${copied} copied, ${skipped} already there, ${failed} failed.` : "\nDry run. Add --copy to copy them.");
if (failed) process.exit(1);
