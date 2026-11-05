
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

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

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">
      <nav className="bg-green-950 text-white px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <h1 className="text-xl font-bold">NISGS ART</h1>

          <div className="flex gap-4 items-center">
            <button
              onClick={() => router.push("/admin")}
              className="font-semibold hover:text-green-300"
            >
              Dashboard
            </button>

            <button
              onClick={handleLogout}
              className="bg-red-600 px-4 py-2 rounded-lg font-bold"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 py-10">
        <h1 className="text-3xl font-extrabold text-green-950">
          Manage Course Folders
        </h1>

        <p className="text-slate-600 mt-2">
          Organise courses by curriculum, academic year and semester.
        </p>

        <form
          onSubmit={handleCreateCourse}
          className="bg-white border rounded-2xl shadow-sm p-6 mt-8 space-y-5"
        >
          <h2 className="text-xl font-bold text-green-950">
            Create New Course Folder
          </h2>

          <div>
            <label className="block font-bold mb-2">Curriculum</label>
            <select
              value={curriculum}
              onChange={(e) => setCurriculum(e.target.value)}
              className="w-full border rounded-lg p-3 bg-white"
            >
              <option value="Old Curriculum">Old Curriculum</option>
              <option value="New Curriculum">New Curriculum</option>
            </select>
          </div>

          <div>
            <label className="block font-bold mb-2">Academic Year</label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full border rounded-lg p-3 bg-white"
            >
              <option value="1">Year 1</option>
              <option value="2">Year 2</option>
              <option value="3">Year 3</option>
              <option value="4">Year 4</option>
              <option value="5">Year 5</option>
            </select>
          </div>

          <div>
            <label className="block font-bold mb-2">Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full border rounded-lg p-3 bg-white"
            >
              <option value="First Semester">First Semester</option>
              <option value="Second Semester">Second Semester</option>
            </select>
          </div>

          <div>
            <label className="block font-bold mb-2">Course Code</label>
            <input
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="e.g. SVY 101"
              required
              className="w-full border rounded-lg p-3"
            />
          </div>

          <div>
            <label className="block font-bold mb-2">Course Name</label>
            <input
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="e.g. Introduction to Surveying"
              required
              className="w-full border rounded-lg p-3"
            />
          </div>

          {message && (
            <p
              className={`p-3 rounded-lg text-sm font-semibold ${
                isError
                  ? "bg-red-100 text-red-800"
                  : "bg-green-100 text-green-800"
              }`}
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-green-800 hover:bg-green-900 text-white font-bold py-3 rounded-lg disabled:opacity-50"
          >
            {saving ? "Creating Folder..." : "Create Course Folder"}
          </button>
        </form>

        <section className="mt-10">
          <h2 className="text-2xl font-bold text-green-950 mb-5">
            Existing Course Folders
          </h2>

          {loading ? (
            <p>Loading courses...</p>
          ) : courses.length === 0 ? (
            <div className="bg-white p-8 rounded-xl border text-center text-slate-600">
              No course folders created yet.
            </div>
          ) : (
            <div className="space-y-8">
              {["Old Curriculum", "New Curriculum"].map((type) => (
                <div key={type}>
                  <h3 className="text-xl font-bold text-green-900 mb-4">
                    {type}
                  </h3>

                  {[1, 2, 3, 4, 5].map((year) => (
                    <div
                      key={year}
                      className="bg-white rounded-xl border p-5 mb-5"
                    >
                      <h4 className="font-bold text-lg mb-4">
                        Year {year}
                      </h4>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {["First Semester", "Second Semester"].map(
                          (sem) => {
                            const semesterCourses = courses.filter(
                              (course) =>
                                course.curriculum === type &&
                                course.academic_year === year &&
                                course.semester === sem
                            );

                            return (
                              <div
                                key={sem}
                                className="border rounded-xl p-4"
                              >
                                <h5 className="font-bold text-green-900 mb-3">
                                  {sem}
                                </h5>

                                {semesterCourses.length === 0 ? (
                                  <p className="text-slate-500 text-sm">
                                    No courses added yet.
                                  </p>
                                ) : (
                                  <div className="space-y-3">
                                    {semesterCourses.map((course) => (
                                      <div
                                        key={course.id}
                                        className="flex flex-wrap justify-between items-center gap-3 border-b pb-3"
                                      >
                                        <div>
                                          <p className="font-bold">
                                            {course.course_code}
                                          </p>
                                          <p className="text-sm text-slate-600">
                                            {course.course_name}
                                          </p>
                                        </div>

                                        <button
                                          onClick={() =>
                                            handleDeleteCourse(course)
                                          }
                                          className="text-red-600 font-semibold text-sm"
                                        >
                                          Delete
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
