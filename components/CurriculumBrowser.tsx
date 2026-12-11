"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import AppShell, { EmptyState } from "@/components/AppShell";
import { ChevronRightIcon, FileIcon, FolderIcon, SearchIcon, UploadIcon } from "@/components/icons";
import { CourseLink, MaterialRow, SearchBox } from "@/components/materials";
import { supabase } from "@/lib/supabase";
import {
  CURRICULA,
  SEMESTERS,
  YEARS,
  matchesCourse,
  useStudentAccess,
  type Course,
  type CurriculumKey,
  type Material,
} from "@/lib/materials";

/**
 * Year → semester → course → files, for one curriculum. Where you are lives in
 * the address (?year=&sem=&course=), so the phone's Back button steps back one
 * folder and a course can be linked to directly.
 */
export default function CurriculumBrowser({ curriculum }: { curriculum: CurriculumKey }) {
  const { name, href: base } = CURRICULA[curriculum];
  const params = useSearchParams();
  const access = useStudentAccess();

  const year = Number(params.get("year")) || null;
  const semester = SEMESTERS.find((s) => s === params.get("sem")) ?? null;
  const courseId = params.get("course");

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  // Files of the open course, remembered with the course they belong to.
  const [loaded, setLoaded] = useState<{ id: string; list: Material[] } | null>(null);

  useEffect(() => {
    if (!access.ready) return;
    (async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id, course_code, course_name, academic_year, semester, curriculum")
        .eq("curriculum", name)
        .order("academic_year")
        .order("semester")
        .order("course_code");
      if (error) setError("Couldn't load the course folders. Check your connection and try again.");
      else setCourses((data as Course[]) || []);
      setLoading(false);
    })();
  }, [access.ready, name]);

  const course = courses.find((c) => c.id === courseId) ?? null;
  const materialsLoading = !!courseId && loaded?.id !== courseId;
  const materials = loaded?.id === courseId ? loaded.list : [];

  useEffect(() => {
    if (!access.ready || !courseId) return;
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("materials")
        .select("id, title, course_code, description, file_path, created_at")
        .eq("course_id", courseId)
        .eq("status", "approved")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (error) setError("Couldn't load the files in this course. Please try again.");
      setLoaded({ id: courseId, list: (data as Material[]) || [] });
    })();
    return () => {
      active = false;
    };
  }, [access.ready, courseId]);

  const link = (p: Record<string, string | number>) =>
    `${base}?${new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)]))}`;

  const yearHref = year ? link({ year }) : base;
  const semHref = year && semester ? link({ year, sem: semester }) : yearHref;

  const searchResults = useMemo(
    () => (query.trim() ? courses.filter((c) => matchesCourse(c, query)) : []),
    [courses, query]
  );

  // Screen title and where the back arrow goes.
  let title: string = name;
  let backHref = "/materials";
  if (course) {
    title = course.course_code;
    backHref = link({ year: course.academic_year, sem: course.semester });
  } else if (year && semester) {
    title = `Year ${year} · ${semester}`;
    backHref = yearHref;
  } else if (year) {
    title = `Year ${year}`;
    backHref = base;
  }

  const crumbs: { label: string; href: string }[] = [{ label: name, href: base }];
  if (year) crumbs.push({ label: `Year ${year}`, href: yearHref });
  if (year && semester) crumbs.push({ label: semester, href: semHref });

  const showSearch = !courseId;
  const searching = showSearch && query.trim().length > 0;

  return (
    <AppShell
      title={title}
      back={backHref}
      hideHeading
    >
      <nav className="mb-4 flex flex-wrap items-center gap-1 text-sm" aria-label="Folder path">
        {crumbs.map((c, i) => (
          <span key={c.href} className="flex items-center gap-1">
            {i > 0 && <ChevronRightIcon size={14} className="text-muted" />}
            <Link
              href={c.href}
              className={`rounded-full px-2.5 py-1 font-semibold ${
                i === crumbs.length - 1 && !course ? "bg-brand-soft text-brand-ink" : "text-muted hover:text-fg"
              }`}
            >
              {c.label}
            </Link>
          </span>
        ))}
      </nav>

      {!course && (
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm text-muted">
              {year && semester
                ? "Pick a course to see its files."
                : year
                  ? "Choose a semester."
                  : "Choose your year, or search for a course."}
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/materials/upload" className="btn btn-soft">
              <UploadIcon size={18} /> Upload
            </Link>
            <Link href="/materials/my-uploads" className="btn btn-secondary">
              My uploads
            </Link>
          </div>
        </div>
      )}

      {showSearch && (
        <div className="mb-6">
          <SearchBox value={query} onChange={setQuery} placeholder={`Search ${name.toLowerCase()} courses`} />
        </div>
      )}

      {error && <p className="notice notice-error mb-5">{error}</p>}

      {!access.ready || loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-24" />
          ))}
        </div>
      ) : searching ? (
        searchResults.length === 0 ? (
          <EmptyState icon={<SearchIcon size={26} />} title="No matching courses">
            Try the course code (like SVG 201) or a word from the course name.
          </EmptyState>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {searchResults.map((c) => (
              <CourseLink key={c.id} course={c} showPlace />
            ))}
          </div>
        )
      ) : courseId ? (
        <CourseFiles course={course} materials={materials} loading={materialsLoading} courseLink={link({ year: year ?? 0, sem: semester ?? "", course: courseId })} />
      ) : year && semester ? (
        <CourseList courses={courses.filter((c) => c.academic_year === year && c.semester === semester)} />
      ) : year ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {SEMESTERS.map((s) => {
            const count = courses.filter((c) => c.academic_year === year && c.semester === s).length;
            return <FolderCard key={s} href={link({ year, sem: s })} title={s} count={count} />;
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {YEARS.map((y) => {
            const count = courses.filter((c) => c.academic_year === y).length;
            return <FolderCard key={y} href={link({ year: y })} title={`Year ${y}`} count={count} big />;
          })}
        </div>
      )}
    </AppShell>
  );
}

function FolderCard({ href, title, count, big }: { href: string; title: string; count: number; big?: boolean }) {
  return (
    <Link
      href={href}
      className={`card group flex transition hover:border-brand/50 active:scale-[0.98] ${
        big ? "flex-col gap-4 p-4 sm:p-5" : "items-center gap-4 p-4"
      }`}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
        <FolderIcon size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">{title}</span>
        <span className="block text-sm text-muted">
          {count} {count === 1 ? "course" : "courses"}
        </span>
      </span>
      {!big && <ChevronRightIcon size={18} className="text-muted" />}
    </Link>
  );
}

function CourseList({ courses }: { courses: Course[] }) {
  if (courses.length === 0) {
    return (
      <EmptyState icon={<FolderIcon size={26} />} title="No course folders yet">
        Course folders for this semester haven&apos;t been added yet.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {courses.map((c) => (
        <CourseLink key={c.id} course={c} />
      ))}
    </div>
  );
}

function CourseFiles({
  course,
  materials,
  loading,
  courseLink,
}: {
  course: Course | null;
  materials: Material[];
  loading: boolean;
  courseLink: string;
}) {
  if (!course) {
    return (
      <EmptyState icon={<FolderIcon size={26} />} title="Course not found">
        This course folder may have been moved or removed.
      </EmptyState>
    );
  }

  return (
    <>
      <div className="card mb-5 overflow-hidden">
        <div className="bg-gradient-to-br from-brand-strong to-brand-deep p-5 text-white sm:p-6">
          <p className="text-xs font-bold tracking-[0.14em] text-green-200">{course.course_code}</p>
          <h1 className="mt-1 text-xl font-extrabold leading-snug sm:text-2xl">{course.course_name}</h1>
          <p className="mt-2 text-sm text-green-100/90">
            Year {course.academic_year} · {course.semester}
            {!loading && ` · ${materials.length} ${materials.length === 1 ? "file" : "files"}`}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton h-36" />
          ))}
        </div>
      ) : materials.length === 0 ? (
        <EmptyState icon={<FileIcon size={26} />} title="No files yet">
          Nobody has shared files for this course yet.{" "}
          <Link href="/materials/upload" className="font-semibold text-brand-ink underline">
            Upload one
          </Link>{" "}
          to help your classmates.
        </EmptyState>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {materials.map((m) => (
            <MaterialRow key={m.id} material={m} courseLink={courseLink} />
          ))}
        </div>
      )}
    </>
  );
}
