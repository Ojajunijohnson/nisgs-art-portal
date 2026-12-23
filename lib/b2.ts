import { AwsClient } from "aws4fetch";

// Backblaze B2 (S3-compatible) access for the "materials" files. Import this
// ONLY from server code (app/api routes): it uses the B2 keys, which must never
// reach the browser. (They aren't NEXT_PUBLIC_, so a browser build would fail
// to read them rather than leak them.)
//
// Needs B2_KEY_ID, B2_APPLICATION_KEY, B2_BUCKET and B2_ENDPOINT
// (e.g. s3.eu-central-003.backblazeb2.com) in the environment.

function config() {
  const keyId = process.env.B2_KEY_ID;
  const appKey = process.env.B2_APPLICATION_KEY;
  const bucket = process.env.B2_BUCKET;
  const endpoint = process.env.B2_ENDPOINT?.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!keyId || !appKey || !bucket || !endpoint) {
    throw new Error("Backblaze settings are missing on the server.");
  }
  // The region is the part after "s3." in the endpoint, e.g. eu-central-003
  const region = endpoint.split(".")[1] || "us-east-1";
  const client = new AwsClient({ accessKeyId: keyId, secretAccessKey: appKey, service: "s3", region });
  return { client, bucket, endpoint };
}

function objectUrl(endpoint: string, bucket: string, key: string) {
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  return new URL(`https://${endpoint}/${bucket}/${encodedKey}`);
}

/** A link that lets whoever has it read (GET) or write (PUT) one file, for `seconds`. */
export async function presignedUrl(key: string, method: "GET" | "PUT", seconds: number) {
  const { client, bucket, endpoint } = config();
  const url = objectUrl(endpoint, bucket, key);
  url.searchParams.set("X-Amz-Expires", String(seconds));
  const signed = await client.sign(new Request(url, { method }), { aws: { signQuery: true } });
  return signed.url;
}

/**
 * Uploads a file from the server (used by the Google Drive import).
 * On failure the error has `status`, the HTTP status Backblaze returned.
 */
export async function putObject(key: string, body: ArrayBuffer | Uint8Array, contentType: string) {
  const { client, bucket, endpoint } = config();
  const bytes = body instanceof Uint8Array ? body : new Uint8Array(body);
  // Sign, then send the bytes ourselves. client.fetch() passes the body on as a
  // stream, which Node uploads without a Content-Length header, and Backblaze
  // (like S3) refuses that with "411 MissingContentLength".
  const signed = await client.sign(objectUrl(endpoint, bucket, key).toString(), {
    method: "PUT",
    headers: { "Content-Type": contentType },
  });
  const res = await fetch(signed.url, { method: "PUT", headers: signed.headers, body: bytes as BodyInit });
  if (!res.ok) {
    const error = new Error(`Backblaze upload failed (${res.status}): ${await res.text()}`);
    throw Object.assign(error, { status: res.status });
  }
}

/** Deletes files. Missing files count as deleted. Returns the keys that failed. */
export async function deleteObjects(keys: string[]) {
  const { client, bucket, endpoint } = config();
  const failed: string[] = [];
  for (const key of keys) {
    const res = await client.fetch(objectUrl(endpoint, bucket, key).toString(), { method: "DELETE" });
    if (!res.ok && res.status !== 404) failed.push(key);
  }
  return failed;
}
