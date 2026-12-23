"use client";

/*
  Bulk import from Google Drive (admins only).

  1. The admin chooses where files go: Old or New curriculum (or "use folder
     names"), and optionally a year and semester.
  2. Scans the Drive folder (must be shared "Anyone with the link"). Files are
     matched to courses by the course code in a folder or file name, e.g.
     "SVY412 - Course Name". See lib/driveImport.ts for the rules.
  3. Shows a preview: course folders to create, files to upload, files skipped.
  4. Creates missing course folders, uploads each file to the "materials"
     bucket and publishes it under its course. Files already imported are
     skipped, so it is safe to run again.
*/

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { fetchAllRows } from "@/lib/fetchAll";
import AppShell from "@/components/AppShell";
import { ChevronRightIcon, DownloadIcon, SearchIcon } from "@/components/icons";
import {
  FIRST_SEMESTER,
  FOLDER,
  NEW_CURRICULUM,
  OLD_CURRICULUM,
  SECOND_SEMESTER,
  folderIdFromLink,
  scanDriveFolder,
  titleFromFileName,
  type CurriculumChoice,
  type DriveItem,
  type ExistingCourse,
  type PlannedCourse,
  type PlannedFile,
  type Skipped,
} from "@/lib/driveImport";

type LogLine = { text: string; ok: boolean };

// What each upload worker is doing right now (shown while importing).
type Activity = { text: string; waiting: boolean } | null;

// When Google or storage is busy, wait this long (seconds) before trying again.
const RETRY_WAITS = [10, 30, 60, 120];
const MAX_TRIES = RETRY_WAITS.length + 1;

const SHORTCUT = "application/vnd.google-apps.shortcut";

type RawDriveItem = DriveItem & {
  shortcutDetails?: { targetId?: string; targetMimeType?: string };
};

// A shortcut in Drive points at another file or folder: use what it points at.
function followShortcut(item: RawDriveItem): DriveItem {
  if (item.mimeType === SHORTCUT && item.shortcutDetails?.targetId) {
    return {
      id: item.shortcutDetails.targetId,
      name: item.name,
      mimeType: item.shortcutDetails.targetMimeType || "",
    };
  }
  return { id: item.id, name: item.name, mimeType: item.mimeType, size: item.size };
}

async function driveError(res: Response) {
  const body = await res.json().catch(() => ({}));
  return new Error(
    body?.error?.message ||
      `Google Drive returned ${res.status}. Check the API key and that the folder is shared "Anyone with the link".`
  );
}

async function getFolder(folderId: string, apiKey: string): Promise<DriveItem> {
  const params = new URLSearchParams({
    fields: "id, name, mimeType, shortcutDetails(targetId, targetMimeType)",
    supportsAllDrives: "true",
    key: apiKey,
  });
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${folderId}?${params}`);
  if (!res.ok) throw await driveError(res);
  const item = followShortcut(await res.json());
  if (item.mimeType !== FOLDER) {
    throw new Error("That link is to a file, not a folder. Paste the link of the folder that holds it.");
  }
  return item;
}

async function listChildren(folderId: string, apiKey: string) {
  const items: DriveItem[] = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: "nextPageToken, files(id, name, mimeType, size, shortcutDetails(targetId, targetMimeType))",
      pageSize: "1000",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      key: apiKey,
    });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`);
    if (!res.ok) throw await driveError(res);
    const data = await res.json();
    items.push(...((data.files || []) as RawDriveItem[]).map(followShortcut));
    pageToken = data.nextPageToken || "";
  } while (pageToken);
  return items;
}

const CURRICULUM_OPTIONS: { value: CurriculumChoice; label: string }[] = [
  { value: OLD_CURRICULUM, label: "Old Curriculum" },
  { value: NEW_CURRICULUM, label: "New Curriculum" },
  { value: "detect", label: "Use folder names" },
];

export default function ImportFromDrive() {
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState("");
  const [link, setLink] = useState("");
  const [apiKey, setApiKey] = useState(process.env.NEXT_PUBLIC_GOOGLE_API_KEY || "");

  // Where the files go. Curriculum must be chosen; year/semester "" = work it out.
  const [curriculum, setCurriculum] = useState<CurriculumChoice | "">("");
  const [year, setYear] = useState("");
  const [semester, setSemester] = useState("");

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
  const [activity, setActivity] = useState<Activity[]>([]);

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

  // A new destination means the last preview no longer applies.
  function changeDestination(update: () => void) {
    update();
    setScanned(false);
    setScanStatus("");
  }

  async function scan() {
    setError("");
    setScanned(false);
    setFinished(false);
    setLog([]);
    setDone(0);

    if (!curriculum) {
      setError("Choose where to import to: Old Curriculum or New Curriculum.");
      return;
    }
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
      const root = await getFolder(rootId, key);

      // Existing course folders and already-imported Drive files
      const { data: existingCourses, error: cErr } = await fetchAllRows<ExistingCourse>((from, to) =>
        supabase
          .from("courses")
          .select("id, course_code, course_name, academic_year, curriculum, semester")
          .order("id")
          .range(from, to)
      );
      if (cErr) throw cErr;

      const { data: existingMaterials, error: mErr } = await fetchAllRows<{ file_path: string }>(
        (from, to) => supabase.from("materials").select("file_path").order("id").range(from, to)
      );
      if (mErr) throw mErr;

      const importedIds = new Set<string>();
      for (const m of existingMaterials) {
        const hit = String(m.file_path).match(/drive-import\/([a-zA-Z0-9_-]+)__/);
        if (hit) importedIds.add(hit[1]);
      }

      const result = await scanDriveFolder({
        root,
        listChildren: (id) => listChildren(id, key),
        existingCourses,
        importedIds,
        destination: {
          curriculum,
          year: year ? Number(year) : null,
          semester: semester || null,
        },
        includeImages,
        onFolder: (n, path) => setScanStatus(`Scanning folder ${n}: ${path || root.name}`),
      });

      setCourses(result.courses);
      setFiles(result.files);
      setAlreadyImported(result.alreadyImported);
      setSkipped(result.skipped);
      setScanned(true);
      setScanStatus(
        `Scanned ${result.foldersSeen} folders in "${root.name}". Ignored ${result.otherTypes} non-document files (web pages, code, videos, etc.)` +
          (includeImages ? "" : " and images") +
          ` and ${result.junkFolders} saved-webpage/code folders.`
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

      // 2. Import files on the server (Vercel downloads from Drive, not this browser)
      const queue = [...files];
      const key = apiKey.trim();
      let count = 0;
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const now: Activity[] = [null, null];
      const show = (w: number, a: Activity) => {
        now[w] = a;
        setActivity([...now]);
      };

      class RetryableError extends Error {}

      async function uploadOne(f: PlannedFile) {
        const course = courses.find((c) => c.key === f.courseKey)!;
        const courseId = ids.get(f.courseKey);
        if (!courseId) throw new Error("its course folder could not be created");

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) throw new Error("Login session expired. Log in again and re-run.");

        const title = f.subPath
          ? `${titleFromFileName(f.name)} (${f.subPath})`
          : titleFromFileName(f.name);

        let res: Response;
        try {
          res = await fetch("/api/admin/drive-import", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              apiKey: key,
              driveId: f.driveId,
              name: f.name,
              mimeType: f.mimeType,
              title,
              description: `Imported from Google Drive: ${f.drivePath}`,
              courseId,
              courseCode: course.course_code,
              curriculum: course.curriculum,
            }),
          });
        } catch {
          throw new RetryableError("connection lost");
        }
        const data = await res.json().catch(() => ({}));
        if (res.ok) return;
        // No JSON error means Vercel itself failed (e.g. a timeout), not our code.
        const platform = !data?.error;
        const msg =
          data?.error ||
          (res.status === 504 ? "the server took too long (timed out)" : `Server returned ${res.status}`);
        // Only wait and retry when it may help; other errors fail at once.
        if (data?.retry === true || res.status === 429 || (platform && res.status >= 500)) {
          throw new RetryableError(msg);
        }
        throw new Error(msg);
      }

      async function worker(w: number) {
        while (queue.length) {
          const f = queue.shift()!;
          let lastErr: unknown = null;
          for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
            show(w, {
              text: `Uploading ${f.drivePath}` + (attempt ? ` (try ${attempt + 1} of ${MAX_TRIES})` : ""),
              waiting: false,
            });
            try {
              await uploadOne(f);
              lastErr = null;
              break;
            } catch (e) {
              lastErr = e;
              if (!(e instanceof RetryableError) || attempt === MAX_TRIES - 1) break;
              const wait = RETRY_WAITS[attempt];
              show(w, {
                text: `${f.drivePath}: ${e.message}. Trying again in ${wait}s (try ${attempt + 2} of ${MAX_TRIES}).`,
                waiting: true,
              });
              await sleep(wait * 1000);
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
        show(w, null);
      }

      await Promise.all([worker(0), worker(1)]);
      setFinished(true);
    } finally {
      setImporting(false);
      setActivity([]);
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
    return (
      <AppShell title="Import from Google Drive" back="/admin">
        <div className="space-y-4">
          <div className="skeleton h-48" />
          <div className="skeleton h-24" />
        </div>
      </AppShell>
    );
  }

  const failed = log.filter((l) => !l.ok).length;
  const percent = files.length ? Math.round((done / files.length) * 100) : 0;

  return (
    <AppShell
      title="Import from Google Drive"
      subtitle="Copy a whole Drive folder into the portal, creating course folders as needed."
      back="/admin"
    >
      <div className="space-y-6">
        {/* Step 1 */}
        <section className="card space-y-5 p-5 sm:p-6">
          <StepHeading n={1} title="Choose where to import to" />

          <div>
            <p id="dest-curriculum" className="field-label">Curriculum</p>
            <div
              className="inline-flex flex-wrap rounded-xl border border-line bg-surface p-1"
              role="radiogroup"
              aria-labelledby="dest-curriculum"
            >
              {CURRICULUM_OPTIONS.map((o) => {
                const active = curriculum === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={scanning || importing}
                    onClick={() => changeDestination(() => setCurriculum(o.value))}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                      active ? "bg-brand-soft text-brand-ink" : "text-muted hover:text-fg"
                    }`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-sm text-muted">
              {curriculum === "detect"
                ? "Files go to Old or New curriculum by the Drive folders they're in (folders named \"Old Curriculum\" or \"New Curriculum\")."
                : curriculum
                  ? `Everything in the Drive folder goes into ${curriculum}.`
                  : "Pick the curriculum these files belong to."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <div>
              <label htmlFor="dest-year" className="field-label">Year</label>
              <select
                id="dest-year"
                value={year}
                disabled={scanning || importing}
                onChange={(e) => changeDestination(() => setYear(e.target.value))}
                className="input"
              >
                <option value="">Work it out</option>
                {[1, 2, 3, 4, 5].map((y) => (
                  <option key={y} value={y}>
                    Year {y} ({y}00 Level)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dest-semester" className="field-label">Semester</label>
              <select
                id="dest-semester"
                value={semester}
                disabled={scanning || importing}
                onChange={(e) => changeDestination(() => setSemester(e.target.value))}
                className="input"
              >
                <option value="">Work it out</option>
                <option value={FIRST_SEMESTER}>First</option>
                <option value={SECOND_SEMESTER}>Second</option>
              </select>
            </div>
          </div>
          <p className="text-sm text-muted">
            &quot;Work it out&quot; uses folder names like &quot;300 Level&quot; or &quot;1st Semester&quot;, then the
            course code (SVY 301 is Year 3, First Semester; SVY 302 is Second Semester). Courses already in the
            portal keep their place. Course folders that don&apos;t exist yet are created for you.
          </p>
        </section>

        {/* Step 2 */}
        <section className="card space-y-5 p-5 sm:p-6">
          <StepHeading n={2} title="Scan a Drive folder" />

          <div>
            <label htmlFor="drive-link" className="field-label">Google Drive folder link</label>
            <input
              id="drive-link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              className="input"
            />
            <p className="mt-1.5 text-sm text-muted">
              The folder must be shared as &quot;Anyone with the link can view&quot;.
            </p>
          </div>

          {!process.env.NEXT_PUBLIC_GOOGLE_API_KEY && (
            <div>
              <label htmlFor="drive-key" className="field-label">Google API key</label>
              <input
                id="drive-key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                className="input"
              />
              <p className="mt-1.5 text-sm text-muted">
                A key with the Google Drive API enabled. It&apos;s remembered on this device only.
              </p>
            </div>
          )}

          <label className="flex items-start gap-3 rounded-xl bg-surface-2 p-3 text-sm">
            <input
              type="checkbox"
              checked={includeImages}
              onChange={(e) => setIncludeImages(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]"
            />
            <span>Also import images (JPG/PNG), e.g. photographed past questions</span>
          </label>

          <button onClick={scan} disabled={scanning || importing || !curriculum} className="btn btn-primary">
            <SearchIcon size={18} />
            {scanning ? "Scanning…" : "Scan folder"}
          </button>

          {scanStatus && <p className="text-sm text-muted">{scanStatus}</p>}
          {error && <p className="notice notice-error">{error}</p>}
        </section>

        {/* Step 3 */}
        {scanned && (
          <section className="card space-y-5 p-5 sm:p-6">
            <StepHeading n={3} title="Check and import" />

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="New course folders" value={newCourses.length} />
              <Stat label="Files to upload" value={files.length} highlight />
              <Stat label="Already imported" value={alreadyImported.length} />
              <Stat label="Skipped" value={skipped.length} />
            </div>

            {courses.length > 0 && (
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                {courses.map((c) => {
                  const cf = files.filter((f) => f.courseKey === c.key);
                  const prev = alreadyImported.filter((f) => f.courseKey === c.key).length;
                  return (
                    <details key={c.key} className="group px-4 py-3">
                      <summary className="flex cursor-pointer list-none items-center gap-3">
                        <ChevronRightIcon size={16} className="shrink-0 text-muted transition group-open:rotate-90" />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <strong>{c.course_code}</strong>
                            {c.course_name !== c.course_code && (
                              <span className="truncate">{c.course_name}</span>
                            )}
                            {!c.existingId && (
                              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-amber-950">
                                New folder
                              </span>
                            )}
                          </span>
                          <span className="block text-xs text-muted">
                            {c.curriculum} · Year {c.academic_year} · {c.semester} · {cf.length} new file(s)
                            {prev ? ` · ${prev} already imported` : ""}
                            {c.guessed && !c.existingId && " · year/semester taken from the course code"}
                          </span>
                        </span>
                      </summary>
                      {cf.length > 0 && (
                        <ul className="mt-2 list-disc space-y-0.5 pl-11 text-sm text-muted">
                          {cf.map((f) => (
                            <li key={f.driveId}>
                              {f.subPath ? `${f.subPath} / ` : ""}
                              {f.name}
                            </li>
                          ))}
                        </ul>
                      )}
                    </details>
                  );
                })}
              </div>
            )}

            {skipped.length > 0 && (
              <details className="notice notice-warning">
                <summary className="cursor-pointer font-semibold">
                  {skipped.length} file(s) will be skipped
                </summary>
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm">
                  {skipped.map((s, i) => (
                    <li key={i}>
                      {s.path} — <em>{s.reason}</em>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <button
              onClick={runImport}
              disabled={importing || (files.length === 0 && newCourses.length === 0)}
              className="btn btn-primary"
            >
              <DownloadIcon size={18} />
              {importing ? `Importing… ${done}/${files.length}` : "Start import"}
            </button>
            {importing && <p className="text-sm text-muted">Keep this page open until it finishes.</p>}
          </section>
        )}

        {/* Progress */}
        {(importing || log.length > 0 || finished) && (
          <section className="card space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{finished ? "Import finished" : "Progress"}</h2>
              {files.length > 0 && <span className="text-sm font-semibold text-muted">{percent}%</span>}
            </div>
            {files.length > 0 && (
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percent}%` }} />
              </div>
            )}
            {finished && (
              <p className={`notice ${failed ? "notice-error" : "notice-success"}`}>
                {done - failed} uploaded, {failed} failed, {skipped.length} skipped.
                {failed > 0 && " Run Scan again to retry only the failed files."}
              </p>
            )}
            {importing && activity.some(Boolean) && (
              <div className="space-y-2" aria-live="polite">
                {activity.map(
                  (a, i) =>
                    a && (
                      <p key={i} className={a.waiting ? "notice notice-warning text-sm" : "text-sm text-muted"}>
                        {a.text}
                      </p>
                    )
                )}
              </div>
            )}
            <div className="max-h-96 space-y-1 overflow-y-auto rounded-xl bg-surface-2 p-3 font-mono text-xs">
              {log.map((l, i) => (
                <p key={i} className={l.ok ? "text-brand-ink" : "text-danger"}>
                  {l.text}
                </p>
              ))}
            </div>
            {finished && (
              <button onClick={downloadReport} className="btn btn-secondary">
                Download report (CSV)
              </button>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}

function StepHeading({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-on-brand">
        {n}
      </span>
      <h2 className="text-lg font-bold">{title}</h2>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`rounded-xl p-3 ${highlight ? "bg-brand-soft text-brand-ink" : "bg-surface-2"}`}>
      <p className="text-2xl font-extrabold leading-none">{value}</p>
      <p className={`mt-1 text-xs font-semibold ${highlight ? "" : "text-muted"}`}>{label}</p>
    </div>
  );
}
