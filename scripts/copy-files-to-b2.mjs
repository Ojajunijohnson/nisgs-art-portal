// Copies every file in Supabase Storage's "materials" bucket to Backblaze B2,
// keeping the same paths, then checks each copy's size matches.
//
//   node scripts/copy-files-to-b2.mjs            copy anything missing, then verify all
//   node scripts/copy-files-to-b2.mjs --verify   only check, copy nothing
//   node scripts/copy-files-to-b2.mjs --limit=5  only the first 5 files (a test)
//
// Safe to stop and re-run: files already in B2 with the right size are skipped.
// It never deletes anything, from Supabase or B2.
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

const VERIFY_ONLY = process.argv.includes("--verify");
const CONCURRENCY = 3;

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
const sbObjectUrl = (key) => `${sbUrl}/storage/v1/object/materials/${key.split("/").map(encodeURIComponent).join("/")}`;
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
      else out.push({ path, size: it.metadata?.size ?? 0, type: it.metadata?.mimetype || "application/octet-stream" });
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

async function copy(file) {
  const res = await fetch(sbObjectUrl(file.path), { headers: sbHeaders });
  if (!res.ok) throw new Error(`Supabase download failed (${res.status})`);
  const body = new Uint8Array(await res.arrayBuffer());
  const put = await b2.fetch(b2Url(file.path), { method: "PUT", body, headers: { "Content-Type": file.type } });
  if (!put.ok) throw new Error(`B2 upload failed (${put.status}): ${(await put.text()).slice(0, 200)}`);
}

// --limit=N: handle only the first N files (for a quick test run)
const limitArg = process.argv.find((a) => a.startsWith("--limit="));
const files = (await listSupabase()).slice(0, limitArg ? Number(limitArg.split("=")[1]) : undefined);
const total = files.reduce((s, f) => s + f.size, 0);
console.log(`${files.length} files, ${mb(total)} MB in Supabase. ${VERIFY_ONLY ? "Checking only." : "Copying what's missing..."}`);

let done = 0, copied = 0, copiedBytes = 0, ok = 0;
const problems = [];
const queue = [...files];

async function worker() {
  while (queue.length) {
    const file = queue.shift();
    try {
      let size = await b2Size(file.path);
      if (size !== file.size && !VERIFY_ONLY) {
        await copy(file);
        copied++;
        copiedBytes += file.size;
        size = await b2Size(file.path);
      }
      if (size === file.size) ok++;
      else problems.push(`${file.path}: ${size === null ? "missing in B2" : `size ${size} vs ${file.size}`}`);
    } catch (e) {
      problems.push(`${file.path}: ${e.message}`);
    }
    done++;
    if (done % 25 === 0 || done === files.length) {
      console.log(`  ${done}/${files.length} checked, ${copied} copied (${mb(copiedBytes)} MB), ${problems.length} problems`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

console.log(`\nDone: ${ok}/${files.length} files present in B2 with matching size.`);
if (problems.length) {
  console.log(`${problems.length} problem(s). Re-run the script to retry:`);
  for (const p of problems.slice(0, 50)) console.log("  " + p);
  process.exit(1);
}
console.log("All files verified. Nothing was deleted from Supabase.");
