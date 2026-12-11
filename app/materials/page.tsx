"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import AppShell, { EmptyState } from "@/components/AppShell";
import { ArrowRightIcon, BookIcon, SearchIcon, UploadIcon } from "@/components/icons";
import { CourseLink, RecentFiles, SearchBox } from "@/components/materials";
import { supabase } from "@/lib/supabase";
import { CURRICULA, matchesCourse, useStudentAccess, type Course } from "@/lib/materials";

const CARDS = [
  {
    key: "new" as const,
    blurb: "Lecture notes, study guides and past questions for the new curriculum.",
  },
  {
    key: "old" as const,
    blurb: "Past questions, notes and textbooks for students on the old curriculum.",
  },
];

export default function MaterialsPage() {
  return (
    <Suspense>
      <Materials />
    </Suspense>
  );
}

function Materials() {
  const access = useStudentAccess();
  const params = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  // A search started on the home screen arrives as ?q=
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!access.ready) return;
    supabase
      .from("courses")
      .select("id, course_code, course_name, academic_year, semester, curriculum")
      .order("course_code")
      .then(({ data, error }) => {
        if (error) setLoadError("Couldn't load courses for search. Check your connection.");
        else setCourses((data as Course[]) || []);
      });
  }, [access.ready]);

  const results = useMemo(
    () => (query.trim() ? courses.filter((c) => matchesCourse(c, query)).slice(0, 30) : []),
    [courses, query]
  );

  const countFor = (name: string) => courses.filter((c) => c.curriculum === name).length;

  return (
    <AppShell title="Materials" subtitle="Find notes, past questions and more for your courses.">
      <div className="mb-6">
        <SearchBox value={query} onChange={setQuery} />
      </div>

      {loadError && <p className="notice notice-error mb-5">{loadError}</p>}

      {query.trim() ? (
        !access.ready ? (
          <div className="skeleton h-24" />
        ) : results.length === 0 ? (
          <EmptyState icon={<SearchIcon size={26} />} title="No matching courses">
            Try the course code (like SVG 201) or a word from the course name.
          </EmptyState>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {results.map((c) => (
              <CourseLink key={c.id} course={c} showPlace />
            ))}
          </div>
        )
      ) : (
        <div className="space-y-8">
          <div className="grid gap-4 md:grid-cols-2">
            {CARDS.map(({ key, blurb }) => {
              const { name, href } = CURRICULA[key];
              const count = countFor(name);
              return (
                <Link
                  key={key}
                  href={href}
                  className="card group relative overflow-hidden p-5 transition hover:border-brand/50 active:scale-[0.99] sm:p-6"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
                    <BookIcon size={24} />
                  </span>
                  <h2 className="mt-4 text-xl font-extrabold">{name}</h2>
                  <p className="mt-1.5 text-sm text-muted">{blurb}</p>
                  <p className="mt-4 flex items-center gap-1.5 text-sm font-bold text-brand-ink">
                    {access.ready && count > 0 ? `${count} course folders` : "Browse folders"}
                    <ArrowRightIcon size={16} className="transition group-hover:translate-x-0.5" />
                  </p>
                </Link>
              );
            })}
          </div>

          <RecentFiles />

          <div className="card flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
              <UploadIcon size={24} />
            </span>
            <div className="flex-1">
              <h2 className="font-bold">Have useful notes or past questions?</h2>
              <p className="text-sm text-muted">Share them with your classmates. An admin checks each upload first.</p>
            </div>
            <div className="flex gap-2">
              <Link href="/materials/upload" className="btn btn-primary">
                Upload
              </Link>
              <Link href="/materials/my-uploads" className="btn btn-secondary">
                My uploads
              </Link>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
