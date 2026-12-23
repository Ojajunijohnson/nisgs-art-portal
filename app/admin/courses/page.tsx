"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AppShell, { EmptyState } from "@/components/AppShell";
import { FolderIcon } from "@/components/icons";

// A course whose name is just its code (e.g. made by the Drive import).
function needsTitle(course: { course_code: string; course_name: string }) {
  const norm = (v: string) => (v || "").replace(/[\s_.-]+/g, "").toUpperCase();
  return !course.course_name?.trim() || norm(course.course_name) === norm(course.course_code);
}

type Course = {
  id: string;
  curriculum: string;
  academic_year: number;
  semester: string;
  course_code: string;
  course_name: string;
  created_at: string;
};

export default function ManageCourses() {
  const router = useRouter();

  const [courses, setCourses] = useState<Course[]>([]);
  const [curriculum, setCurriculum] = useState("Old Curriculum");
  const [academicYear, setAcademicYear] = useState("1");
  const [semester, setSemester] = useState("First Semester");
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [viewCurriculum, setViewCurriculum] = useState("Old Curriculum");

  // Renaming one course at a time
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [renameSaving, setRenameSaving] = useState(false);
  const [renameError, setRenameError] = useState("");

  useEffect(() => {
    async function initialize() {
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

      await loadCourses();
    }

    initialize();
  }, [router]);

  async function loadCourses() {
    setLoading(true);

    const { data, error } = await supabase
      .from("courses")
      .select("*")
      .order("curriculum")
      .order("academic_year")
      .order("semester")
      .order("course_code");

    if (error) {
      setIsError(true);
      setMessage("Unable to load courses: " + error.message);
    } else {
      setCourses(data || []);
    }

    setLoading(false);
  }

  async function handleCreateCourse(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setIsError(false);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Please log in again.");
      }

      const { error } = await supabase.from("courses").insert({
        curriculum,
        academic_year: Number(academicYear),
        semester,
        course_code: courseCode.trim().toUpperCase(),
        course_name: courseName.trim(),
        created_by: user.id,
      });

      if (error) throw error;

      setMessage("Course folder created successfully!");
      setCourseCode("");
      setCourseName("");

      await loadCourses();
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCourse(course: Course) {
    const confirmed = window.confirm(
      `Delete ${course.course_code} - ${course.course_name}?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("courses")
      .delete()
      .eq("id", course.id);

    if (error) {
      setIsError(true);
      setMessage("Unable to delete course: " + error.message);
      return;
    }

    setIsError(false);
    setMessage("Course folder deleted.");
    await loadCourses();
  }

  function startRename(course: Course) {
    setRenamingId(course.id);
    setDraftName(needsTitle(course) ? "" : course.course_name);
    setRenameError("");
  }

  function cancelRename() {
    setRenamingId(null);
    setDraftName("");
    setRenameError("");
  }

  async function saveRename(course: Course) {
    const name = draftName.replace(/\s+/g, " ").trim();
    if (!name) {
      setRenameError("Enter a course title.");
      return;
    }
    if (name === course.course_name) {
      cancelRename();
      return;
    }

    setRenameSaving(true);
    setRenameError("");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Login session expired. Please log in again.");

      const res = await fetch("/api/admin/courses", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ id: course.id, course_name: name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Server returned ${res.status}`);

      const saved: string = data?.course?.course_name ?? name;
      setCourses((prev) => prev.map((c) => (c.id === course.id ? { ...c, course_name: saved } : c)));
      cancelRename();
    } catch (error) {
      setRenameError(error instanceof Error ? error.message : "Couldn't rename the course.");
    } finally {
      setRenameSaving(false);
    }
  }

  const untitled = courses.filter((c) => c.curriculum === viewCurriculum && needsTitle(c)).length;

  return (
    <AppShell
      title="Courses"
      subtitle="Organise course folders by curriculum, year and semester."
      back="/admin"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr] lg:items-start">
        <form onSubmit={handleCreateCourse} className="card space-y-4 p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Create a course folder</h2>

          <div>
            <label htmlFor="course-curriculum" className="field-label">Curriculum</label>
            <select
              id="course-curriculum"
              value={curriculum}
              onChange={(e) => setCurriculum(e.target.value)}
              className="input"
            >
              <option value="Old Curriculum">Old Curriculum</option>
              <option value="New Curriculum">New Curriculum</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="course-year" className="field-label">Year</label>
              <select
                id="course-year"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="input"
              >
                <option value="1">Year 1</option>
                <option value="2">Year 2</option>
                <option value="3">Year 3</option>
                <option value="4">Year 4</option>
                <option value="5">Year 5</option>
              </select>
            </div>

            <div>
              <label htmlFor="course-semester" className="field-label">Semester</label>
              <select
                id="course-semester"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="input"
              >
                <option value="First Semester">First</option>
                <option value="Second Semester">Second</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="course-code" className="field-label">Course code</label>
            <input
              id="course-code"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="e.g. SVY 101"
              required
              className="input"
            />
          </div>

          <div>
            <label htmlFor="course-name" className="field-label">Course name</label>
            <input
              id="course-name"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="e.g. Introduction to Surveying"
              required
              className="input"
            />
          </div>

          {message && (
            <p className={`notice ${isError ? "notice-error" : "notice-success"}`}>{message}</p>
          )}

          <button type="submit" disabled={saving} className="btn btn-primary btn-block">
            {saving ? "Creating folder..." : "Create course folder"}
          </button>
        </form>

        <section aria-label="Existing course folders">
          <div className="mb-4 inline-flex rounded-xl border border-line bg-surface p-1" role="tablist">
            {["Old Curriculum", "New Curriculum"].map((type) => {
              const n = courses.filter((c) => c.curriculum === type).length;
              const active = viewCurriculum === type;
              return (
                <button
                  key={type}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewCurriculum(type)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    active ? "bg-brand-soft text-brand-ink" : "text-muted hover:text-fg"
                  }`}
                >
                  {type} <span className="font-normal opacity-70">· {n}</span>
                </button>
              );
            })}
          </div>

          {!loading && untitled > 0 && (
            <p className="notice notice-warning mb-4 text-sm">
              {untitled} {untitled === 1 ? "course" : "courses"} in {viewCurriculum} only {untitled === 1 ? "has" : "have"} a
              code for a name. Use Rename to give {untitled === 1 ? "it" : "them"} a proper title.
            </p>
          )}

          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-40" />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <EmptyState icon={<FolderIcon size={28} />} title="No course folders yet">
              Create the first one with the form.
            </EmptyState>
          ) : (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((year) => (
                <div key={year} className="card p-4 sm:p-5">
                  <h3 className="mb-3 font-extrabold">Year {year}</h3>

                  <div className="grid gap-4 md:grid-cols-2">
                    {["First Semester", "Second Semester"].map((sem) => {
                      const semesterCourses = courses.filter(
                        (course) =>
                          course.curriculum === viewCurriculum &&
                          course.academic_year === year &&
                          course.semester === sem
                      );

                      return (
                        <div key={sem} className="rounded-xl bg-surface-2 p-3">
                          <h4 className="eyebrow mb-2">{sem}</h4>

                          {semesterCourses.length === 0 ? (
                            <p className="text-sm text-muted">No courses added yet.</p>
                          ) : (
                            <ul className="divide-y divide-line">
                              {semesterCourses.map((course) =>
                                renamingId === course.id ? (
                                  <li key={course.id} className="py-2">
                                    <form
                                      onSubmit={(e) => {
                                        e.preventDefault();
                                        saveRename(course);
                                      }}
                                      className="space-y-2"
                                    >
                                      <label htmlFor={`rename-${course.id}`} className="block text-sm font-bold">
                                        {course.course_code} title
                                      </label>
                                      <input
                                        id={`rename-${course.id}`}
                                        value={draftName}
                                        onChange={(e) => setDraftName(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === "Escape") cancelRename();
                                        }}
                                        placeholder="e.g. Introduction to Surveying"
                                        maxLength={150}
                                        autoFocus
                                        className="input"
                                      />
                                      {renameError && <p className="notice notice-error text-sm">{renameError}</p>}
                                      <div className="flex gap-2">
                                        <button type="submit" disabled={renameSaving} className="btn btn-primary">
                                          {renameSaving ? "Saving…" : "Save"}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={cancelRename}
                                          disabled={renameSaving}
                                          className="btn btn-secondary"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </form>
                                  </li>
                                ) : (
                                  <li key={course.id} className="flex items-center gap-1.5 py-2">
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-bold">{course.course_code}</p>
                                      {needsTitle(course) ? (
                                        <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                                          Needs a title
                                        </p>
                                      ) : (
                                        <p className="truncate text-sm text-muted">{course.course_name}</p>
                                      )}
                                    </div>
                                    <button
                                      onClick={() => startRename(course)}
                                      disabled={renameSaving}
                                      aria-label={`Rename ${course.course_code}`}
                                      className="rounded-lg px-2.5 py-1.5 text-sm font-semibold text-brand-ink hover:bg-brand-soft"
                                    >
                                      Rename
                                    </button>
                                    <button
                                      onClick={() => handleDeleteCourse(course)}
                                      aria-label={`Delete ${course.course_code}`}
                                      className="rounded-lg px-2.5 py-1.5 text-sm font-semibold text-danger hover:bg-danger-soft"
                                    >
                                      Delete
                                    </button>
                                  </li>
                                )
                              )}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
