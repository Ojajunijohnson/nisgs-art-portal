"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { fetchAllRows } from "@/lib/fetchAll";
import { materialFileUrl, removeMaterialFiles, uploadMaterialFile } from "@/lib/fileStorage";
import AppShell, { EmptyState } from "@/components/AppShell";
import {
  BookIcon,
  CheckIcon,
  ClockIcon,
  ExternalIcon,
  FileIcon,
  SearchIcon,
  UploadIcon,
  XIcon,
} from "@/components/icons";

/** How many materials the list shows before "Show more". */
const PAGE = 30;

type Course = {
  id: string;
  course_code: string;
  course_name: string;
  academic_year: number;
  curriculum: string;
  semester: string;
};

type Material = {
  id: number;
  title: string;
  course_code: string;
  course_id: string | null;
  curriculum: string;
  description: string;
  file_path: string;
  status: string;
  uploader_id: string;
  created_at: string;
};

export default function ManageMaterials() {
  const router = useRouter();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [curriculum, setCurriculum] = useState("Old Curriculum");
  const [academicYear, setAcademicYear] = useState("1");
  const [semester, setSemester] = useState("First Semester");
  const [courseId, setCourseId] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success"
  );
  const [tab, setTab] = useState<"pending" | "approved" | "rejected" | null>(null);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [materialsLoading, setMaterialsLoading] = useState(true);

  async function loadCourses() {
    setCoursesLoading(true);

    const { data, error } = await supabase
      .from("courses")
      .select(
        "id, course_code, course_name, academic_year, curriculum, semester"
      )
      .order("academic_year")
      .order("course_code");

    if (error) {
      setMessageType("error");
      setMessage("Unable to load course folders: " + error.message);
    } else {
      setCourses(data || []);
    }

    setCoursesLoading(false);
  }

  async function loadMaterials() {
    const { data, error } = await fetchAllRows<Material>((from, to) =>
      supabase
        .from("materials")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to)
    );

    if (error) {
      setMessageType("error");
      setMessage(error.message);
    } else {
      setMaterials((data || []) as Material[]);
    }
  }

  useEffect(() => {
    // Wait until the sign-in has loaded and is confirmed as an admin before
    // asking for materials; otherwise the list comes back empty.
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

      await Promise.all([loadCourses(), loadMaterials()]);
      setMaterialsLoading(false);
    }

    init();
  }, [router]);

  const availableCourses = courses.filter(
    (course) =>
      course.curriculum === curriculum &&
      course.academic_year === Number(academicYear) &&
      course.semester === semester
  );


  function getCourse(material: Material) {
    return courses.find((course) => course.id === material.course_id);
  }

  async function uploadMaterial(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setMessage("");

    if (!courseId) {
      setMessageType("error");
      setMessage("Please select an existing course folder.");
      return;
    }

    if (!file) {
      setMessageType("error");
      setMessage("Please select a file.");
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setMessageType("error");
      setMessage("File size must not exceed 50MB.");
      return;
    }

    const selectedCourse = courses.find(
      (course) => course.id === courseId
    );

    if (!selectedCourse) {
      setMessageType("error");
      setMessage("Selected course folder could not be found.");
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Please log in again.");
      }

      const filePath = `${user.id}/${Date.now()}-${file.name}`;

      const { error: uploadError } = await uploadMaterialFile(filePath, file);

      if (uploadError) {
        throw new Error(uploadError);
      }

      const { error: insertError } = await supabase
        .from("materials")
        .insert({
          title,
          course_code: selectedCourse.course_code,
          course_id: selectedCourse.id,
          curriculum: selectedCourse.curriculum,
          description,
          file_path: filePath,
          uploader_id: user.id,
          status: "approved",
        });

      if (insertError) {
        await removeMaterialFiles([filePath]);
        throw insertError;
      }

      setMessageType("success");
      setMessage("Material uploaded and linked to its course folder successfully!");

      setTitle("");
      setDescription("");
      setCourseId("");
      setFile(null);

      const fileInput = document.getElementById(
        "material-file"
      ) as HTMLInputElement;

      if (fileInput) {
        fileInput.value = "";
      }

      await loadMaterials();
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(material: Material, status: string) {
    const action = status === "approved" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} "${material.title}"?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("materials")
      .update({ status })
      .eq("id", material.id);

    if (error) {
      setMessageType("error");
      setMessage(error.message);
      return;
    }

    setMessageType("success");
    setMessage(`Material ${status} successfully.`);

    await loadMaterials();
  }

  async function openMaterialFile(material: Material) {
    const { data: url, error } = await materialFileUrl(material.file_path);

    if (error || !url) {
      setMessageType("error");
      setMessage(error || "Unable to open this material.");
      return;
    }

    window.open(url, "_blank");
  }

  async function deleteMaterial(material: Material) {
    const confirmed = window.confirm(
      `Delete "${material.title}" permanently?`
    );

    if (!confirmed) return;

    const { error: fileError } = await removeMaterialFiles([material.file_path]);

    if (fileError) {
      setMessageType("error");
      setMessage(fileError);
      return;
    }

    const { error } = await supabase
      .from("materials")
      .delete()
      .eq("id", material.id);

    if (error) {
      setMessageType("error");
      setMessage(error.message);
      return;
    }

    setMessageType("success");
    setMessage("Material deleted successfully.");

    await loadMaterials();
  }

  const pendingMaterials = materials.filter(
    (material) => material.status === "pending"
  );

  const approvedMaterials = materials.filter(
    (material) => material.status === "approved"
  );

  const rejectedMaterials = materials.filter(
    (material) => material.status === "rejected"
  );

  const tabs = [
    { key: "pending", label: "Waiting", items: pendingMaterials },
    { key: "approved", label: "Approved", items: approvedMaterials },
    { key: "rejected", label: "Rejected", items: rejectedMaterials },
  ] as const;

  const activeTab = tab ?? (pendingMaterials.length ? "pending" : "approved");
  const query = search.trim().toLowerCase();
  const tabItems = tabs.find((t) => t.key === activeTab)!.items;
  const shownItems = query
    ? tabItems.filter((m) => {
        const course = getCourse(m);
        return `${m.title} ${m.course_code} ${course?.course_name || ""} ${m.description || ""}`
          .toLowerCase()
          .includes(query);
      })
    : tabItems;

  return (
    <AppShell
      title="Academic materials"
      subtitle="Upload, review and manage learning resources."
      back="/admin"
    >
      <div className="space-y-6">
        {message && (
          <p className={`notice break-words ${messageType === "success" ? "notice-success" : "notice-error"}`}>
            {message}
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,380px)] lg:items-start">
          {/* Materials list */}
          <section aria-label="Materials" className="min-w-0 space-y-4">
            <div className="flex flex-wrap gap-2" role="tablist">
              {tabs.map((t) => {
                const active = activeTab === t.key;
                const waiting = t.key === "pending" && t.items.length > 0;
                return (
                  <button
                    key={t.key}
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setTab(t.key);
                      setLimit(PAGE);
                    }}
                    className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      active ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-muted hover:text-fg"
                    }`}
                  >
                    {t.label}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                        waiting ? "bg-amber-400 text-amber-950" : "bg-surface-2"
                      }`}
                    >
                      {materialsLoading ? "–" : t.items.length.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <SearchIcon size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="search"
                placeholder="Search by title, course code or name"
                aria-label="Search materials"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLimit(PAGE);
                }}
                className="input pl-12"
              />
            </div>

            {activeTab === "pending" && pendingMaterials.length > 0 && (
              <p className="text-sm text-muted">
                Open each submission and check its course before approving or rejecting it.
              </p>
            )}

            {materialsLoading ? (
              <div className="space-y-3" aria-label="Loading materials">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="skeleton h-28" />
                ))}
              </div>
            ) : shownItems.length === 0 ? (
              <EmptyState icon={<BookIcon size={28} />} title={query ? "No materials match your search." : `No ${tabs.find((t) => t.key === activeTab)!.label.toLowerCase()} materials.`}>
                {activeTab === "pending" && !query ? "New student uploads will show up here." : null}
              </EmptyState>
            ) : (
              <>
                <ul className="card divide-y divide-line overflow-hidden">
                  {shownItems.slice(0, limit).map((material) => {
                    const course = getCourse(material);
                    return (
                      <li key={material.id} className="space-y-3 px-5 py-4">
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              material.status === "pending"
                                ? "bg-amber-400 text-amber-950"
                                : material.status === "rejected"
                                ? "bg-danger-soft text-danger"
                                : "bg-brand-soft text-brand-ink"
                            }`}
                          >
                            {material.status === "pending" ? <ClockIcon size={18} /> : <FileIcon size={18} />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-bold break-words">{material.title}</p>
                            <p className="mt-0.5 text-sm text-muted">
                              {course ? (
                                <>
                                  <span className="font-semibold text-fg">{course.course_code}</span> · {course.course_name}
                                  <span className="block text-xs">
                                    {course.curriculum} · Year {course.academic_year} · {course.semester}
                                  </span>
                                </>
                              ) : (
                                <>
                                  {material.course_code || "No course"}{" "}
                                  <span className="text-danger">· not linked to a course folder</span>
                                </>
                              )}
                            </p>
                            {material.description && (
                              <p className="mt-1 line-clamp-2 text-sm text-muted">{material.description}</p>
                            )}
                            {material.status === "pending" && (
                              <p className="mt-1 break-all text-xs text-muted">Submitted by {material.uploader_id}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pl-12">
                          <button
                            type="button"
                            onClick={() => openMaterialFile(material)}
                            className="btn btn-secondary px-3 py-1.5 text-sm"
                          >
                            <ExternalIcon size={15} />
                            Open
                          </button>

                          {material.status === "pending" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => updateStatus(material, "approved")}
                                className="btn btn-primary px-3 py-1.5 text-sm"
                              >
                                <CheckIcon size={15} />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => updateStatus(material, "rejected")}
                                className="btn border border-danger/40 px-3 py-1.5 text-sm text-danger hover:bg-danger-soft"
                              >
                                <XIcon size={15} />
                                Reject
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => deleteMaterial(material)}
                              className="btn border border-danger/40 px-3 py-1.5 text-sm text-danger hover:bg-danger-soft"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {shownItems.length > limit && (
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-sm text-muted">
                      Showing {limit.toLocaleString()} of {shownItems.length.toLocaleString()}
                    </p>
                    <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="btn btn-secondary">
                      Show more
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Upload form */}
          <form onSubmit={uploadMaterial} className="card space-y-4 p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <UploadIcon size={20} className="text-brand-ink" />
              Upload a material
            </h2>

            <div>
              <label htmlFor="material-title" className="field-label">Title</label>
              <input
                id="material-title"
                type="text"
                placeholder="e.g. Introduction to Surveying"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="input"
              />
            </div>

            <div>
              <label htmlFor="material-curriculum" className="field-label">Curriculum</label>
              <select
                id="material-curriculum"
                value={curriculum}
                onChange={(e) => {
                  setCurriculum(e.target.value);
                  setCourseId("");
                }}
                className="input"
              >
                <option value="Old Curriculum">Old Curriculum</option>
                <option value="New Curriculum">New Curriculum</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="material-year" className="field-label">Year</label>
                <select
                  id="material-year"
                  value={academicYear}
                  onChange={(e) => {
                    setAcademicYear(e.target.value);
                    setCourseId("");
                  }}
                  className="input"
                >
                  {[1, 2, 3, 4, 5].map((year) => (
                    <option key={year} value={year}>
                      Year {year}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="material-semester" className="field-label">Semester</label>
                <select
                  id="material-semester"
                  value={semester}
                  onChange={(e) => {
                    setSemester(e.target.value);
                    setCourseId("");
                  }}
                  className="input"
                >
                  <option value="First Semester">First</option>
                  <option value="Second Semester">Second</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="material-course" className="field-label">Course folder</label>
              <select
                id="material-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                required
                disabled={coursesLoading || availableCourses.length === 0}
                className="input"
              >
                <option value="">
                  {coursesLoading
                    ? "Loading course folders..."
                    : availableCourses.length === 0
                    ? "No course folders for this choice"
                    : "Choose a course folder"}
                </option>

                {availableCourses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.course_code} - {course.course_name}
                  </option>
                ))}
              </select>

              {availableCourses.length === 0 && !coursesLoading && (
                <p className="mt-1.5 text-sm text-danger">
                  No matching course folder exists. Create it first under Courses.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="material-description" className="field-label">Description</label>
              <textarea
                id="material-description"
                placeholder="Optional"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="input"
              />
            </div>

            <div>
              <label htmlFor="material-file" className="field-label">File</label>
              <input
                id="material-file"
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
                className="input file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:font-semibold file:text-brand-ink"
              />
              <p className="mt-1.5 text-sm text-muted">PDF, Word, PowerPoint or Excel. Maximum size: 50MB.</p>
            </div>

            <button
              type="submit"
              disabled={loading || coursesLoading || availableCourses.length === 0}
              className="btn btn-primary btn-block"
            >
              {loading ? "Uploading..." : "Upload and publish"}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
