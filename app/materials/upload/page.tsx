
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Course = {
  id: string;
  course_code: string;
  course_name: string;
  academic_year: number;
};

export default function UploadMaterial() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [curriculum, setCurriculum] = useState("Old Curriculum");
  const [academicYear, setAcademicYear] = useState("1");
  const [courseId, setCourseId] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  useEffect(() => {
    async function loadCourses() {
      setCoursesLoading(true);
      setCourseId("");
      setCourses([]);

      const { data, error } = await supabase
        .from("courses")
        .select("id, course_code, course_name, academic_year")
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

  async function handleLogout() {
    setLoggingOut(true);
    setMessage("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessageType("error");
      setMessage("Unable to log out. Please try again.");
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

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

      const { error: storageError } = await supabase.storage
        .from("materials")
        .upload(filePath, file);

      if (storageError) throw storageError;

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
        await supabase.storage.from("materials").remove([filePath]);
        throw databaseError;
      }

      setMessageType("success");
      setMessage("Material submitted successfully! Await admin approval.");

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

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <nav className="bg-green-950 text-white px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-4">
          <h1 className="text-xl font-extrabold text-white">NISGS ART</h1>

          <div className="flex items-center gap-4">
            <a href="/" className="text-white font-semibold hover:text-green-300">
              Home
            </a>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-bold disabled:opacity-50"
            >
              {loggingOut ? "Logging Out..." : "Logout"}
            </button>
          </div>
        </div>
      </nav>

      <section className="max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-extrabold text-green-950">
          Upload Academic Material
        </h1>

        <p className="text-slate-700 mt-2 leading-relaxed">
          Share useful academic resources with other students.
          All submissions require admin approval.
        </p>

        <form
          onSubmit={handleUpload}
          className="bg-white p-7 rounded-2xl shadow-md border border-slate-300 mt-8 space-y-5"
        >
          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Material Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Introduction to Surveying"
              required
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-950 bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Curriculum
            </label>
            <select
              value={curriculum}
              onChange={(e) => setCurriculum(e.target.value)}
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-950 bg-white"
            >
              <option value="Old Curriculum">Old Curriculum</option>
              <option value="New Curriculum">New Curriculum</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Academic Year
            </label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-950 bg-white"
            >
              {[1, 2, 3, 4, 5].map((year) => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Select Course Folder
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              required
              disabled={coursesLoading || courses.length === 0}
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-950 bg-white disabled:bg-slate-100"
            >
              <option value="">
                {coursesLoading
                  ? "Loading courses..."
                  : courses.length === 0
                  ? "No courses available for this year"
                  : "Choose a course"}
              </option>

              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.course_code} - {course.course_name}
                </option>
              ))}
            </select>

            {courses.length === 0 && !coursesLoading && (
              <p className="text-sm text-red-600 mt-2">
                No course folders found. Please contact an administrator.
              </p>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe this material"
              required
              rows={4}
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-950 bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-2">
              Select File
            </label>
            <input
              id="material-file"
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
              required
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full border border-slate-400 rounded-lg p-3 text-slate-900 bg-white"
            />
            <p className="text-sm text-slate-700 mt-2 font-medium">
              PDF, Word, PowerPoint or Excel. Maximum size: 50MB.
            </p>
          </div>

          {message && (
            <p
              className={`text-sm font-semibold p-4 rounded-lg ${
                messageType === "success"
                  ? "text-green-950 bg-green-100 border border-green-300"
                  : "text-red-950 bg-red-100 border border-red-300"
              }`}
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || coursesLoading || courses.length === 0}
            className="w-full bg-green-700 text-white py-4 rounded-lg font-extrabold text-base hover:bg-green-800 transition disabled:opacity-50"
          >
            {loading ? "SUBMITTING..." : "SUBMIT FOR APPROVAL"}
          </button>
        </form>
      </section>
    </main>
  );
}
