
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { CheckIcon, UploadIcon } from "@/components/icons";
import { supabase } from "@/lib/supabase";
import { removeMaterialFiles, uploadMaterialFile } from "@/lib/fileStorage";

type Course = {
  id: string;
  course_code: string;
  course_name: string;
  academic_year: number;
  semester: string;
};

export default function UploadMaterial() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [curriculum, setCurriculum] = useState("Old Curriculum");
  const [academicYear, setAcademicYear] = useState("1");
  const [courseId, setCourseId] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  useEffect(() => {
    async function loadCourses() {
      setCoursesLoading(true);
      setCourseId("");
      setCourses([]);

      const { data, error } = await supabase
        .from("courses")
        .select("id, course_code, course_name, academic_year, semester")
        .eq("curriculum", curriculum)
        .eq("academic_year", Number(academicYear))
        .order("course_code");

      if (error) {
        setMessageType("error");
        setMessage("Unable to load courses: " + error.message);
      } else {
        setCourses(data || []);
      }

      setCoursesLoading(false);
    }

    loadCourses();
  }, [curriculum, academicYear]);

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!courseId) {
      setMessageType("error");
      setMessage("Please select a course folder.");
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

    setLoading(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Please log in before uploading materials.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, verification_status")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        throw new Error("Unable to verify your student account.");
      }

      if (
        profile.role !== "student" ||
        profile.verification_status !== "verified"
      ) {
        throw new Error("Only verified students can upload materials.");
      }

      const selectedCourse = courses.find(
        (course) => course.id === courseId
      );

      if (!selectedCourse) {
        throw new Error("Selected course could not be found. Please select again.");
      }

      const filePath = `${user.id}/${Date.now()}-${file.name}`;

      const { error: storageError } = await uploadMaterialFile(filePath, file);

      if (storageError) throw new Error(storageError);

      const { error: databaseError } = await supabase
        .from("materials")
        .insert({
          title,
          course_code: selectedCourse.course_code,
          course_id: selectedCourse.id,
          description,
          curriculum,
          file_path: filePath,
          uploader_id: user.id,
          status: "pending",
        });

      if (databaseError) {
        await removeMaterialFiles([filePath]);
        throw databaseError;
      }

      setMessageType("success");
      setMessage("Uploaded! An admin will review it before it appears in the course folder.");

      setTitle("");
      setDescription("");
      setCourseId("");
      setFile(null);

      const fileInput = document.getElementById(
        "material-file"
      ) as HTMLInputElement;

      if (fileInput) fileInput.value = "";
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

  const semesters = ["First Semester", "Second Semester"];

  return (
    <AppShell
      title="Upload material"
      subtitle="Share notes and past questions with your classmates. An admin checks every upload before it's published."
      back="/materials"
    >
      <form onSubmit={handleUpload} className="card mx-auto max-w-2xl space-y-5 p-5 sm:p-7">
        <div>
          <label htmlFor="title" className="field-label">Title</label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. SVG 201 past questions 2024"
            required
            className="input"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="curriculum" className="field-label">Curriculum</label>
            <select id="curriculum" value={curriculum} onChange={(e) => setCurriculum(e.target.value)} className="input">
              <option value="Old Curriculum">Old Curriculum</option>
              <option value="New Curriculum">New Curriculum</option>
            </select>
          </div>

          <div>
            <label htmlFor="year" className="field-label">Year</label>
            <select id="year" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="input">
              {[1, 2, 3, 4, 5].map((year) => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="course" className="field-label">Course</label>
          <select
            id="course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            required
            disabled={coursesLoading || courses.length === 0}
            className="input"
          >
            <option value="">
              {coursesLoading ? "Loading courses..." : courses.length === 0 ? "No courses for this year yet" : "Choose a course"}
            </option>
            {semesters.map((sem) => {
              const list = courses.filter((c) => c.semester === sem);
              if (list.length === 0) return null;
              return (
                <optgroup key={sem} label={sem}>
                  {list.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.course_code} - {course.course_name}
                    </option>
                  ))}
                </optgroup>
              );
            })}
            {courses
              .filter((c) => !semesters.includes(c.semester))
              .map((course) => (
                <option key={course.id} value={course.id}>
                  {course.course_code} - {course.course_name}
                </option>
              ))}
          </select>
          {courses.length === 0 && !coursesLoading && (
            <p className="mt-2 text-sm text-muted">No course folders yet for this year. Please contact an administrator.</p>
          )}
        </div>

        <div>
          <label htmlFor="description" className="field-label">Description</label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's in this file? e.g. 2022-2024 exam questions with solutions"
            required
            rows={4}
            className="input"
          />
        </div>

        <div>
          <span className="field-label">File</span>
          <label
            htmlFor="material-file"
            className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
              file ? "border-brand bg-brand-soft" : "border-line hover:border-brand/60 hover:bg-surface-2"
            }`}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-brand-ink shadow-card">
              {file ? <CheckIcon size={24} /> : <UploadIcon size={24} />}
            </span>
            <span className="max-w-full truncate font-semibold">{file ? file.name : "Tap to choose a file"}</span>
            <span className="text-xs text-muted">
              {file ? `${(file.size / 1024 / 1024).toFixed(1)} MB · tap to change` : "PDF, Word, PowerPoint or Excel, up to 50 MB"}
            </span>
          </label>
          <input
            id="material-file"
            type="file"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="sr-only"
          />
        </div>

        {message && (
          <p role="status" className={`notice ${messageType === "success" ? "notice-success" : "notice-error"}`}>
            {message}
            {messageType === "success" && (
              <>
                {" "}
                <Link href="/materials/my-uploads" className="font-bold underline">
                  See my uploads
                </Link>
              </>
            )}
          </p>
        )}

        <button type="submit" disabled={loading || coursesLoading || courses.length === 0} className="btn btn-primary btn-block">
          {loading ? "Uploading..." : "Submit for approval"}
        </button>
      </form>
    </AppShell>
  );
}
