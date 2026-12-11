"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export const CURRICULA = {
  new: { name: "New Curriculum", href: "/materials/new" },
  old: { name: "Old Curriculum", href: "/materials/old" },
} as const;

export type CurriculumKey = keyof typeof CURRICULA;
export type CurriculumName = (typeof CURRICULA)[CurriculumKey]["name"];

export const SEMESTERS = ["First Semester", "Second Semester"] as const;
export const YEARS = [1, 2, 3, 4, 5] as const;

export type Course = {
  id: string;
  course_code: string;
  course_name: string;
  academic_year: number;
  semester: string;
  curriculum?: string;
};

export type Material = {
  id: number;
  title: string;
  course_code: string;
  description: string | null;
  file_path: string;
  created_at: string;
};

export function curriculumKey(name?: string | null): CurriculumKey {
  return name === CURRICULA.old.name ? "old" : "new";
}

/** Link that opens a course folder directly. */
export function courseHref(course: Pick<Course, "id" | "academic_year" | "semester" | "curriculum">) {
  const key = curriculumKey(course.curriculum);
  const params = new URLSearchParams({
    year: String(course.academic_year),
    sem: course.semester,
    course: course.id,
  });
  return `${CURRICULA[key].href}?${params}`;
}

/** Matches a course against a search like "svg 201", "svg201" or "geodesy". */
export function matchesCourse(course: Course, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const code = course.course_code.toLowerCase();
  const compact = q.replace(/\s+/g, "");
  return (
    code.includes(q) ||
    code.replace(/\s+/g, "").includes(compact) ||
    course.course_name.toLowerCase().includes(q)
  );
}

// ---- File type badges -------------------------------------------------------

type FileKind = { label: string; className: string };

export function fileKind(path: string): FileKind {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return { label: "PDF", className: "bg-red-500/12 text-red-600 dark:text-red-400" };
  if (ext === "doc" || ext === "docx") return { label: "DOC", className: "bg-blue-500/12 text-blue-600 dark:text-blue-400" };
  if (ext === "ppt" || ext === "pptx") return { label: "PPT", className: "bg-orange-500/12 text-orange-600 dark:text-orange-400" };
  if (ext === "xls" || ext === "xlsx" || ext === "csv") return { label: "XLS", className: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" };
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) return { label: "IMG", className: "bg-purple-500/12 text-purple-600 dark:text-purple-400" };
  return { label: ext ? ext.slice(0, 4).toUpperCase() : "FILE", className: "bg-surface-2 text-muted" };
}

// ---- Recently opened files (kept on this device only) ----------------------

export type RecentFile = {
  id: number;
  title: string;
  course_code: string;
  file_path: string;
  course_href?: string;
  opened_at: number;
};

const RECENT_KEY = "nisgs-recent-files";
const RECENT_MAX = 8;
const RECENT_EVENT = "nisgs-recent-files-changed";

function readRecent(): RecentFile[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeRecent(list: RecentFile[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
    window.dispatchEvent(new Event(RECENT_EVENT));
  } catch {
    // Storage full or blocked: recents are a convenience, so ignore.
  }
}

export function rememberFile(file: Omit<RecentFile, "opened_at">) {
  writeRecent([{ ...file, opened_at: Date.now() }, ...readRecent().filter((f) => f.id !== file.id)]);
}

export function forgetFile(id: number) {
  writeRecent(readRecent().filter((f) => f.id !== id));
}

export function clearRecentFiles() {
  writeRecent([]);
}

export function useRecentFiles() {
  const [files, setFiles] = useState<RecentFile[]>([]);

  useEffect(() => {
    const update = () => setFiles(readRecent());
    update();
    window.addEventListener(RECENT_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(RECENT_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return files;
}

/** Opens a material in a new tab through a short-lived signed link. Returns an error message, or null. */
export async function openMaterialFile(filePath: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from("materials").createSignedUrl(filePath, 3600);
  if (error || !data?.signedUrl) {
    return "This file couldn't be opened. It may have been removed. Please try again.";
  }
  window.open(data.signedUrl, "_blank", "noopener");
  return null;
}

export function timeAgo(ms: number) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return new Date(ms).toLocaleDateString();
}

// ---- Access -----------------------------------------------------------------

type Access = { ready: boolean; isAdmin: boolean; firstName: string };

/**
 * Only verified students and admins may see materials. Anyone else is sent to
 * the login page. `ready` turns true once access is confirmed.
 */
export function useStudentAccess(): Access {
  const router = useRouter();
  const [access, setAccess] = useState<Access>({ ready: false, isAdmin: false, firstName: "" });

  useEffect(() => {
    let active = true;

    (async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, verification_status, full_name")
        .eq("id", user.id)
        .single();

      const isAdmin = profile?.role === "admin";
      const isVerifiedStudent = profile?.role === "student" && profile?.verification_status === "verified";

      if (!profile || (!isAdmin && !isVerifiedStudent)) {
        router.replace("/login");
        return;
      }

      if (active) {
        setAccess({ ready: true, isAdmin, firstName: (profile.full_name || "").trim().split(/\s+/)[0] || "" });
      }
    })();

    return () => {
      active = false;
    };
  }, [router]);

  return access;
}
