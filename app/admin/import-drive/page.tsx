"use client";

/*
  Bulk import from Google Drive (admins only).

  Expected Drive layout (extra subfolders inside a course are fine):
    <root>/<OLD CURRICULUM | NEW CURRICULUM ...>/<300 LEVEL>/<1ST SEMESTER>/<SVY412 - COURSE NAME>/files

  What it does:
    1. Scans the Drive folder (must be shared "Anyone with the link").
    2. Shows a preview: course folders to create, files to upload, files skipped.
    3. Creates missing course folders, uploads each file to the "materials"
       bucket and publishes it under its course. Files already imported are
       skipped, so it is safe to run again.
*/

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Course = {
  id: string;
  course_code: string;
  course_name: string;
  academic_year: number;
  curriculum: string;
  semester: string;
};

type DriveItem = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
};

type PlannedFile = {
  driveId: string;
  name: string;
  mimeType: string;
  size: number;
  drivePath: string; // e.g. "OLD CURRICULUM / 400 LEVEL / 1ST SEMESTER / SVY412 ..."
  subPath: string; // subfolders inside the course folder, e.g. "GEODESY TEST"
  courseKey: string;
};

type PlannedCourse = {
  key: string;
  curriculum: string;
  academic_year: number;
  semester: string;
  course_code: string;
  course_name: string;
  existingId?: string;
};

type Skipped = { path: string; reason: string };

type LogLine = { text: string; ok: boolean };

const FOLDER = "application/vnd.google-apps.folder";

// Only real study materials are imported (same types the normal upload form accepts).
const DOC_EXTS = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx"];
const IMAGE_EXTS = ["jpg", "jpeg", "png"];

// Folders that hold saved web pages, code builds, etc. — never study materials.
function isJunkFolder(name: string) {
  return (
    /_files$/i.test(name) ||
    /^\.(vs|git|vscode)$/i.test(name) ||
    /^(bin|obj|debug|release|node_modules|__macosx)$/i.test(name)
  );
}

function fileExt(name: string) {
  const m = name.match(/\.([A-Za-z0-9]+)$/);
  return m ? m[1].toLowerCase() : "";
}
const MAX_SIZE = 50 * 1024 * 1024;

// Google Docs/Sheets/Slides have no file to download, so export them.
const EXPORTS: Record<string, { mime: string; ext: string }> = {
  "application/vnd.google-apps.document": { mime: "application/pdf", ext: "pdf" },
  "application/vnd.google-apps.presentation": { mime: "application/pdf", ext: "pdf" },
  "application/vnd.google-apps.spreadsheet": {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ext: "xlsx",
  },
};

function folderIdFromLink(link: string) {
  const m =
    link.match(/folders\/([a-zA-Z0-9_-]+)/) || link.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{15,}$/.test(link.trim()) ? link.trim() : null;
}

function parseCurriculum(name: string) {
  const n = name.toUpperCase();
  if (n.includes("OLD")) return "Old Curriculum";
  if (n.includes("NEW") || n.includes("CCMAS")) return "New Curriculum";
  return null;
}

function parseYear(name: string) {
  const n = name.toUpperCase();
  const level = n.match(/([1-5])00\s*L/);
  if (level) return Number(level[1]);
  const year = n.match(/(?:YEAR|YR)\s*([1-5])/);
  return year ? Number(year[1]) : null;
}

function parseSemester(name: string) {
  const n = name.toUpperCase();
  if (/\b(1ST|FIRST|1)\b/.test(n) && n.includes("SEM")) return "First Semester";
  if (/\b(2ND|SECOND|2)\b/.test(n) && n.includes("SEM")) return "Second Semester";
  if (n.includes("HARMATTAN")) return "First Semester";
  if (n.includes("RAIN")) return "Second Semester";
  return null;
}

function parseCourse(name: string) {
  const m = name.trim().match(/^([A-Za-z]{2,4})\s*-?\s*(\d{3}[A-Za-z]?)\s*[-–:.]?\s*(.*)$/);
  if (!m) return null;
  return {
    code: (m[1] + m[2]).toUpperCase(),
    name: m[3].trim() || (m[1] + m[2]).toUpperCase(),
  };
}

function normCode(code: string) {
  return code.replace(/\s+/g, "").toUpperCase();
}

function safeFileName(name: string) {
  return name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/_+/g, "_").slice(0, 120);
}

function titleFromFileName(name: string) {
  return name.replace(/\.[A-Za-z0-9]{1,5}$/, "").replace(/[_]+/g, " ").trim() || name;
}

async function listChildren(folderId: string, apiKey: string) {
  const items: DriveItem[] = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: "nextPageToken, files(id, name, mimeType, size)",
      pageSize: "1000",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      key: apiKey,
    });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(
        body?.error?.message ||
          `Google Drive returned ${res.status}. Check the API key and that the folder is shared "Anyone with the link".`
      );
    }
    const data = await res.json();
    items.push(...(data.files || []));
    pageToken = data.nextPageToken || "";
  } while (pageToken);
  return items;
}

async function downloadDriveFile(file: PlannedFile, apiKey: string) {
  const exp = EXPORTS[file.mimeType];
  const url = exp
    ? `https://www.googleapis.com/drive/v3/files/${file.driveId}/export?mimeType=${encodeURIComponent(
        exp.mime
      )}&key=${apiKey}`
    : `https://www.googleapis.com/drive/v3/files/${file.driveId}?alt=media&supportsAllDrives=true&key=${apiKey}`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message || `Download failed (${res.status})`);
  }
  return res.blob();
}

export default function ImportFromDrive() {
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState("");
  const [link, setLink] = useState("");
  const [apiKey, setApiKey] = useState(process.env.NEXT_PUBLIC_GOOGLE_API_KEY || "");

  const [scanning, setScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState("");
  const [error, setError] = useState("");

  const [courses, setCourses] = useState<PlannedCourse[]>([]);
  const [files, setFiles] = useState<PlannedFile[]>([]);
  const [alreadyImported, setAlreadyImported] = useState<PlannedFile[]>([]);
  const [skipped, setSkipped] = useState<Skipped[]>([]);
  const [scanned, setScanned] = useState(false);
  const [includeImages, setIncludeImages] = useState(false);

  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState(0);
  const [log, setLog] = useState<LogLine[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/login");
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      if (profile?.role !== "admin") {
        router.replace("/");
        return;
      }
      setUserId(user.id);
      try {
        const saved = localStorage.getItem("nisgs-google-api-key");
        if (saved && !process.env.NEXT_PUBLIC_GOOGLE_API_KEY) setApiKey(saved);
      } catch {}
      setReady(true);
    }
    init();
  }, [router]);

  const newCourses = useMemo(() => courses.filter((c) => !c.existingId), [courses]);

  async function scan() {
    setError("");
    setScanned(false);
    setFinished(false);
    setLog([]);
    setDone(0);

    const rootId = folderIdFromLink(link);
    if (!rootId) {
      setError("That doesn't look like a Google Drive folder link.");
      return;
    }
    if (!apiKey.trim()) {
      setError("Enter the Google API key first.");
      return;
    }
    try {
      localStorage.setItem("nisgs-google-api-key", apiKey.trim());
    } catch {}

    setScanning(true);
    try {
      const key = apiKey.trim();

      // Existing course folders and already-imported Drive files
      const { data: existingCourses, error: cErr } = await supabase
        .from("courses")
        .select("id, course_code, course_name, academic_year, curriculum, semester");
      if (cErr) throw cErr;

      const { data: existingMaterials, error: mErr } = await supabase
        .from("materials")
        .select("file_path");
      if (mErr) throw mErr;

      const importedIds = new Set<string>();
      for (const m of existingMaterials || []) {
        const hit = String(m.file_path).match(/drive-import\/([a-zA-Z0-9_-]+)__/);
        if (hit) importedIds.add(hit[1]);
      }

      const courseMap = new Map<string, PlannedCourse>();
      const planned: PlannedFile[] = [];
      const already: PlannedFile[] = [];
      const skips: Skipped[] = [];
      let foldersSeen = 0;
      let junkFolders = 0;
      let otherTypes = 0;
      const allowed = includeImages ? [...DOC_EXTS, ...IMAGE_EXTS] : DOC_EXTS;

      type Ctx = {
        path: string[];
        curriculum: string | null;
        year: number | null;
        semester: string | null;
        courseKey: string | null;
        courseDepth: number;
      };

      async function walk(folderId: string, ctx: Ctx) {
        foldersSeen++;
        setScanStatus(`Scanning folder ${foldersSeen}: ${ctx.path.join(" / ") || "root"}`);
        const children = await listChildren(folderId, key);

        for (const item of children) {
          const path = [...ctx.path, item.name];

          if (item.mimeType === FOLDER) {
            if (isJunkFolder(item.name)) {
              junkFolders++;
              continue;
            }
            const next: Ctx = { ...ctx, path };
            if (!ctx.courseKey) {
              next.curriculum = ctx.curriculum || parseCurriculum(item.name);
              next.year = ctx.year ?? parseYear(item.name);
              next.semester = ctx.semester || parseSemester(item.name);

              const course = parseCourse(item.name);
              if (course && next.curriculum && next.year && next.semester) {
                const k = [next.curriculum, next.year, next.semester, normCode(course.code)].join("|");
                if (!courseMap.has(k)) {
                  const existing = ((existingCourses || []) as Course[]).find(
                    (c) =>
                      c.curriculum === next.curriculum &&
                      c.academic_year === next.year &&
                      c.semester === next.semester &&
                      normCode(c.course_code) === normCode(course.code)
                  );
                  courseMap.set(k, {
                    key: k,
                    curriculum: next.curriculum,
                    academic_year: next.year,
                    semester: next.semester,
                    course_code: course.code,
                    course_name: existing?.course_name || course.name,
                    existingId: existing?.id,
                  });
                }
                next.courseKey = k;
                next.courseDepth = path.length;
              }
            }
            await walk(item.id, next);
            continue;
          }

          // A file
          if (!ctx.courseKey) {
            skips.push({
              path: path.join(" / "),
              reason: "Not inside a course folder (e.g. 'SVY412 - Course Name')",
            });
            continue;
          }
          if (!EXPORTS[item.mimeType] && !allowed.includes(fileExt(item.name))) {
            otherTypes++;
            continue;
          }
          const size = Number(item.size || 0);
          if (size > MAX_SIZE) {
            skips.push({ path: path.join(" / "), reason: "Larger than 50MB" });
            continue;
          }

          const pf: PlannedFile = {
            driveId: item.id,
            name: item.name,
            mimeType: item.mimeType,
            size,
            drivePath: path.join(" / "),
            subPath: path.slice(ctx.courseDepth, -1).join(" / "),
            courseKey: ctx.courseKey,
          };
          if (importedIds.has(item.id)) already.push(pf);
          else planned.push(pf);
        }
      }

      await walk(rootId, {
        path: [],
        curriculum: null,
        year: null,
        semester: null,
        courseKey: null,
        courseDepth: 0,
      });

      // Only keep course folders that actually receive files (no empty folders).
      const used = new Set([...planned, ...already].map((f) => f.courseKey));
      setCourses(
        [...courseMap.values()]
          .filter((c) => used.has(c.key))
          .sort((a, b) => a.key.localeCompare(b.key))
      );
      setFiles(planned);
      setAlreadyImported(already);
      setSkipped(skips);
      setScanned(true);
      setScanStatus(
        `Scanned ${foldersSeen} folders. Ignored ${otherTypes} non-document files (web pages, code, videos, etc.)` +
          (includeImages ? "" : " and images") +
          ` and ${junkFolders} saved-webpage/code folders.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scan failed.");
      setScanStatus("");
    } finally {
      setScanning(false);
    }
  }

  async function runImport() {
    if (!window.confirm(
      `Create ${newCourses.length} course folder(s) and upload ${files.length} file(s)?`
    )) return;

    setImporting(true);
    setFinished(false);
    setDone(0);
    const lines: LogLine[] = [];
    const push = (text: string, ok: boolean) => {
      lines.unshift({ text, ok });
      setLog([...lines]);
    };

    try {
      // 1. Create missing course folders
      const ids = new Map<string, string>();
      for (const c of courses) {
        if (c.existingId) {
          ids.set(c.key, c.existingId);
          continue;
        }
        const { data, error } = await supabase
          .from("courses")
          .insert({
            curriculum: c.curriculum,
            academic_year: c.academic_year,
            semester: c.semester,
            course_code: c.course_code,
            course_name: c.course_name,
            created_by: userId,
          })
          .select("id")
          .single();
        if (error || !data) {
          push(`✗ Course ${c.course_code}: ${error?.message}`, false);
        } else {
          ids.set(c.key, data.id);
          push(`✓ Created course folder ${c.course_code} (${c.curriculum}, Year ${c.academic_year}, ${c.semester})`, true);
        }
      }
      setCourses((prev) => prev.map((c) => ({ ...c, existingId: ids.get(c.key) || c.existingId })));

      // 2. Upload files, 3 at a time
      const queue = [...files];
      const key = apiKey.trim();
      let count = 0;

      async function uploadOne(f: PlannedFile) {
        const course = courses.find((c) => c.key === f.courseKey)!;
        const courseId = ids.get(f.courseKey);
        if (!courseId) throw new Error("its course folder could not be created");

        const blob = await downloadDriveFile(f, key);
        if (blob.size > MAX_SIZE) throw new Error("larger than 50MB");

        const exp = EXPORTS[f.mimeType];
        const fileName = exp ? `${f.name}.${exp.ext}` : f.name;
        const filePath = `${userId}/drive-import/${f.driveId}__${safeFileName(fileName)}`;

        const { error: upErr } = await supabase.storage
          .from("materials")
          .upload(filePath, blob, {
            upsert: true,
            contentType: exp ? exp.mime : f.mimeType || blob.type,
          });
        if (upErr) throw upErr;

        const title = f.subPath
          ? `${titleFromFileName(f.name)} (${f.subPath})`
          : titleFromFileName(f.name);

        const { error: insErr } = await supabase.from("materials").insert({
          title,
          course_code: course.course_code,
          course_id: courseId,
          curriculum: course.curriculum,
          description: `Imported from Google Drive: ${f.drivePath}`,
          file_path: filePath,
          uploader_id: userId,
          status: "approved",
        });
        if (insErr) {
          await supabase.storage.from("materials").remove([filePath]);
          throw insErr;
        }
      }

      async function worker() {
        while (queue.length) {
          const f = queue.shift()!;
          let lastErr: unknown = null;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              await uploadOne(f);
              lastErr = null;
              break;
            } catch (e) {
              lastErr = e;
            }
          }
          if (lastErr) {
            const msg =
              lastErr instanceof Error
                ? lastErr.message
                : (lastErr as { message?: string })?.message || "failed";
            push(`✗ ${f.drivePath}: ${msg}`, false);
          } else {
            push(`✓ ${f.drivePath}`, true);
          }
          count++;
          setDone(count);
        }
      }

      await Promise.all([worker(), worker(), worker()]);
      setFinished(true);
    } finally {
      setImporting(false);
    }
  }

  function downloadReport() {
    const rows = [
      "status,detail",
      ...log.map((l) => `${l.ok ? "ok" : "failed"},"${l.text.replace(/"/g, '""')}"`),
      ...skipped.map((s) => `skipped,"${(s.path + " — " + s.reason).replace(/"/g, '""')}"`),
    ];
    const url = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "drive-import-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!ready) {
    return <main className="min-h-screen bg-gray-100 p-6 text-gray-700">Checking admin access…</main>;
  }

  const failed = log.filter((l) => !l.ok).length;

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-green-950 text-white p-6">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-2xl font-bold">Import Materials from Google Drive</h1>
          <p className="text-green-200 mt-2">
            Copies a whole Drive folder into the portal, creating course folders as needed.
          </p>
          <a href="/admin" className="inline-block mt-4 text-white hover:text-green-300">
            ← Back to Admin Dashboard
          </a>
        </div>
      </header>

      <section className="max-w-5xl mx-auto p-6 space-y-6">
        <div className="bg-white p-6 rounded-xl shadow space-y-4">
          <div>
            <label className="block font-semibold mb-2 text-gray-900">Google Drive folder link</label>
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              className="w-full border p-3 rounded-lg text-gray-900"
            />
            <p className="text-sm text-gray-600 mt-1">
              The folder must be shared as &quot;Anyone with the link can view&quot;.
            </p>
          </div>

          {!process.env.NEXT_PUBLIC_GOOGLE_API_KEY && (
            <div>
              <label className="block font-semibold mb-2 text-gray-900">Google API key</label>
              <input
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                className="w-full border p-3 rounded-lg text-gray-900"
              />
              <p className="text-sm text-gray-600 mt-1">
                A key with the Google Drive API enabled. It&apos;s remembered on this device only.
              </p>
            </div>
          )}

          <label className="flex items-center gap-2 text-gray-900">
            <input
              type="checkbox"
              checked={includeImages}
              onChange={(e) => setIncludeImages(e.target.checked)}
            />
            Also import images (JPG/PNG), e.g. photographed past questions
          </label>

          <button
            onClick={scan}
            disabled={scanning || importing}
            className="bg-green-900 hover:bg-green-800 text-white px-6 py-3 rounded-lg font-semibold disabled:opacity-50"
          >
            {scanning ? "Scanning…" : "1. Scan folder"}
          </button>

          {scanStatus && <p className="text-sm text-gray-700">{scanStatus}</p>}
          {error && <p className="p-4 rounded-lg bg-red-100 text-red-900">{error}</p>}
        </div>

        {scanned && (
          <div className="bg-white p-6 rounded-xl shadow space-y-4">
            <h2 className="text-xl font-bold text-gray-900">Preview</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
              <Stat label="New course folders" value={newCourses.length} />
              <Stat label="Files to upload" value={files.length} />
              <Stat label="Already imported" value={alreadyImported.length} />
              <Stat label="Skipped" value={skipped.length} />
            </div>

            {courses.map((c) => {
              const cf = files.filter((f) => f.courseKey === c.key);
              const prev = alreadyImported.filter((f) => f.courseKey === c.key).length;
              return (
                <details key={c.key} className="border rounded-lg p-3">
                  <summary className="cursor-pointer text-gray-900">
                    <strong>{c.course_code}</strong> – {c.course_name}{" "}
                    <span className="text-gray-600 text-sm">
                      ({c.curriculum}, Year {c.academic_year}, {c.semester}) · {cf.length} new file(s)
                      {prev ? ` · ${prev} already imported` : ""}
                    </span>{" "}
                    {!c.existingId && (
                      <span className="text-xs bg-yellow-200 text-yellow-900 px-2 py-0.5 rounded">new folder</span>
                    )}
                  </summary>
                  <ul className="mt-2 text-sm text-gray-700 list-disc pl-5">
                    {cf.map((f) => (
                      <li key={f.driveId}>
                        {f.subPath ? `${f.subPath} / ` : ""}
                        {f.name}
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}

            {skipped.length > 0 && (
              <details className="border border-orange-300 rounded-lg p-3">
                <summary className="cursor-pointer text-orange-900 font-semibold">
                  {skipped.length} file(s) will be skipped
                </summary>
                <ul className="mt-2 text-sm text-gray-700 list-disc pl-5">
                  {skipped.map((s) => (
                    <li key={s.path}>
                      {s.path} — <em>{s.reason}</em>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <button
              onClick={runImport}
              disabled={importing || (files.length === 0 && newCourses.length === 0)}
              className="bg-green-900 hover:bg-green-800 text-white px-6 py-3 rounded-lg font-semibold disabled:opacity-50"
            >
              {importing ? `Importing… ${done}/${files.length}` : "2. Start import"}
            </button>
            {importing && (
              <p className="text-sm text-gray-700">Keep this page open until it finishes.</p>
            )}
          </div>
        )}

        {(log.length > 0 || finished) && (
          <div className="bg-white p-6 rounded-xl shadow space-y-3">
            <h2 className="text-xl font-bold text-gray-900">
              {finished ? "Import finished" : "Progress"}
            </h2>
            {files.length > 0 && (
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div
                  className="bg-green-700 h-3 rounded-full"
                  style={{ width: `${Math.round((done / files.length) * 100)}%` }}
                />
              </div>
            )}
            {finished && (
              <p className={failed ? "text-red-800" : "text-green-800"}>
                {done - failed} uploaded, {failed} failed, {skipped.length} skipped.
                {failed > 0 && " Run Scan again to retry only the failed files."}
              </p>
            )}
            <div className="max-h-96 overflow-y-auto text-sm font-mono space-y-1">
              {log.map((l, i) => (
                <p key={i} className={l.ok ? "text-green-800" : "text-red-700"}>
                  {l.text}
                </p>
              ))}
            </div>
            {finished && (
              <button onClick={downloadReport} className="bg-blue-700 text-white px-4 py-2 rounded-lg">
                Download report (CSV)
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-gray-50 border rounded-lg p-3">
      <p className="text-2xl font-bold text-green-900">{value}</p>
      <p className="text-xs text-gray-600">{label}</p>
    </div>
  );
}
