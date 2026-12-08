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
  drivePath: string;
  subPath: string;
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
const MAX_SIZE = 50 * 1024 * 1024;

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
                    course_name: existing?.course_name || course.n
