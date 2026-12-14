// Deletes files from Supabase Storage's "materials" bucket, but only those
// already in Backblaze B2 at the same path with the same size.
// Files missing from B2 (or with a different size) are left alone and listed.
//
//   node scripts/delete-supabase-copies.mjs            dry run: check and count, delete nothing
//   node scripts/delete-supabase-copies.mjs --delete   delete the checked files from Supabase
//
// Deleting from Supabase is permanent. Run copy-files-to-b2.mjs first.
// Reads settings from .env.local (Supabase service key and the four B2_ values).

import { readFileSync } from "node:fs";
import { AwsClient } from "aws4fetch";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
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

const DELETE = process.argv.includes("--delete");
const CONCURRENCY = 5;
const BATCH = 100;

const sbUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const sbHeaders = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
const endpoint = env.B2_ENDPOINT.replace(/^https?:\/\//, "").replace(/\/+$/, "");
const b2 = new AwsClient({
  accessKeyId: env.B2_KEY_ID,
  secretAccessKey: env.B2_APPLICATION_KEY,
  service: "s3",
  region: endpoint.split(".")[1] || "us-east-1",
});
const b2Url = (key) => `https://${endpoint}/${env.B2_BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`;
const mb = (n) => (n / 1024 / 1024).toFixed(1);

async function listSupabase(prefix = "") {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await fetch(`${sbUrl}/storage/v1/object/list/materials`, {
      method: "POST",
      headers: { ...sbHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 1000, offset }),
    });
    const items = await res.json();
    if (!Array.isArray(items)) throw new Error("Supabase list failed: " + JSON.stringify(items));
    for (const it of items) {
      const path = prefix ? `${prefix}/${it.name}` : it.name;
      if (it.id === null) out.push(...(await listSupabase(path)));
      else out.push({ path, size: it.metadata?.size ?? 0 });
    }
    if (items.length < 1000) return out;
  }
}

async function b2Size(key) {
  const res = await b2.fetch(b2Url(key), { method: "HEAD" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`B2 check failed (${res.status})`);
  return Number(res.headers.get("content-length"));
}

const files = await listSupabase();
console.log(`${files.length} files, ${mb(files.reduce((s, f) => s + f.size, 0))} MB in Supabase. Checking each is in B2...`);

const safe = [];
const skipped = [];
const queue = [...files];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const file = queue.shift();
      try {
        const size = await b2Size(file.path);
        if (size === file.size) safe.push(file);
        else skipped.push(`${file.path}: ${size === null ? "missing in B2" : `size ${size} vs ${file.size}`}`);
      } catch (e) {
        skipped.push(`${file.path}: ${e.message}`);
      }
    }
  })
);

const safeBytes = safe.reduce((s, f) => s + f.size, 0);
console.log(`${safe.length} files (${mb(safeBytes)} MB) are in B2 and can be deleted from Supabase.`);
if (skipped.length) {
  console.log(`${skipped.length} file(s) will be kept in Supabase:`);
  for (const s of skipped.slice(0, 50)) console.log("  " + s);
}

if (!DELETE) {
  console.log("\nDry run: nothing was deleted. Add --delete to delete them.");
  process.exit(0);
}

let deleted = 0;
const failed = [];
for (let i = 0; i < safe.length; i += BATCH) {
  const paths = safe.slice(i, i + BATCH).map((f) => f.path);
  const res = await fetch(`${sbUrl}/storage/v1/object/materials`, {
    method: "DELETE",
    headers: { ...sbHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: paths }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !Array.isArray(body)) {
    failed.push(...paths);
    console.log(`  batch ${i / BATCH + 1} failed (${res.status}): ${JSON.stringify(body).slice(0, 200)}`);
    continue;
  }
  deleted += body.length;
  console.log(`  ${Math.min(i + BATCH, safe.length)}/${safe.length} done, ${deleted} deleted`);
}

console.log(`\nDeleted ${deleted} files from Supabase. ${failed.length ? `${failed.length} failed; re-run to retry.` : ""}`);
