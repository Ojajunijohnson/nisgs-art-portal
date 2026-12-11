"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRightIcon, ClockIcon, ExternalIcon, FolderIcon, SearchIcon, XIcon } from "@/components/icons";
import {
  clearRecentFiles,
  courseHref,
  fileKind,
  forgetFile,
  openMaterialFile,
  rememberFile,
  timeAgo,
  useRecentFiles,
  type Course,
  type Material,
} from "@/lib/materials";

export function FileBadge({ path }: { path: string }) {
  const kind = fileKind(path);
  return (
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold ${kind.className}`}>
      {kind.label}
    </span>
  );
}

/** One downloadable file in a course folder. Opening it also adds it to "Recently opened". */
export function MaterialRow({ material, courseLink }: { material: Material; courseLink?: string }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    setOpening(true);
    setError("");
    const problem = await openMaterialFile(material.file_path);
    setOpening(false);
    if (problem) {
      setError(problem);
      return;
    }
    rememberFile({
      id: material.id,
      title: material.title,
      course_code: material.course_code,
      file_path: material.file_path,
      course_href: courseLink,
    });
  }

  return (
    <div className="card p-4">
      <div className="flex items-start gap-3.5">
        <FileBadge path={material.file_path} />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold leading-snug">{material.title}</h3>
          {material.description && <p className="mt-1 line-clamp-3 text-sm text-muted">{material.description}</p>}
          <p className="mt-1.5 text-xs text-muted">Added {new Date(material.created_at).toLocaleDateString()}</p>
        </div>
      </div>
      <button onClick={open} disabled={opening} className="btn btn-primary mt-4 w-full sm:w-auto">
        <ExternalIcon size={18} />
        {opening ? "Opening..." : "Open file"}
      </button>
      {error && <p className="notice notice-error mt-3">{error}</p>}
    </div>
  );
}

/** "Recently opened" list. Renders nothing when there are no recent files. */
export function RecentFiles({ limit = 5, title = "Recently opened" }: { limit?: number; title?: string }) {
  const files = useRecentFiles();
  const [error, setError] = useState("");
  const [openingId, setOpeningId] = useState<number | null>(null);

  if (files.length === 0) return null;

  async function open(id: number, path: string) {
    setOpeningId(id);
    setError("");
    const problem = await openMaterialFile(path);
    setOpeningId(null);
    if (problem) {
      setError(problem);
      forgetFile(id);
      return;
    }
    const file = files.find((f) => f.id === id);
    if (file) rememberFile(file);
  }

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ClockIcon size={18} className="text-brand-ink" /> {title}
        </h2>
        <button onClick={clearRecentFiles} className="text-sm font-semibold text-muted hover:text-fg">
          Clear
        </button>
      </div>
      <ul className="card divide-y divide-line overflow-hidden">
        {files.slice(0, limit).map((file) => (
          <li key={file.id} className="flex items-center">
            <button
              onClick={() => open(file.id, file.file_path)}
              disabled={openingId === file.id}
              className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 disabled:opacity-60"
            >
              <FileBadge path={file.file_path} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{file.title}</span>
                <span className="block truncate text-xs text-muted">
                  {file.course_code} · {openingId === file.id ? "Opening..." : timeAgo(file.opened_at)}
                </span>
              </span>
            </button>
            <button
              onClick={() => forgetFile(file.id)}
              className="mr-2 rounded-full p-2 text-muted hover:bg-surface-2 hover:text-fg"
              aria-label={`Remove ${file.title} from recently opened`}
            >
              <XIcon size={16} />
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="notice notice-error mt-3">{error}</p>}
    </section>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder = "Search courses, e.g. SVG 201",
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <div className="relative">
      <SearchIcon size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
      <input
        type="search"
        inputMode="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-label="Search courses"
        className="input rounded-2xl py-3.5 pl-12 pr-11 shadow-card"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted hover:bg-surface-2"
          aria-label="Clear search"
        >
          <XIcon size={16} />
        </button>
      )}
    </div>
  );
}

/** A tappable course folder row, linking straight into the folder. */
export function CourseLink({ course, showPlace }: { course: Course; showPlace?: boolean }) {
  return (
    <Link href={courseHref(course)} className="card flex items-center gap-3.5 p-4 transition hover:border-brand/50 active:scale-[0.99]">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
        <FolderIcon size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold tracking-wide text-brand-ink">{course.course_code}</span>
        <span className="block font-semibold leading-snug">{course.course_name}</span>
        {showPlace && (
          <span className="mt-0.5 block text-xs text-muted">
            {course.curriculum} · Year {course.academic_year} · {course.semester}
          </span>
        )}
      </span>
      <ChevronRightIcon size={18} className="shrink-0 text-muted" />
    </Link>
  );
}
