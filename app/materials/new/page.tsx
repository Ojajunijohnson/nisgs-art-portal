"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Course = {
  id: string;
  course_code: string;
  course_name: string;
  academic_year: number;
  semester: string;
};

type Material = {
  id: number;
  title: string;
  course_code: string;
  description: string;
  file_path: string;
  created_at: string;
};

export default function NewCurriculum() {
  const router = useRouter();

  const [courses, setCourses] = useState<Course[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);

  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<string | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const [loading, setLoading] = useState(true);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    async function checkAccess() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, verification_status")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        router.replace("/login");
        return;
      }

      const isAdmin = profile.role === "admin";
      const isVerifiedStudent =
        profile.role === "student" &&
        profile.verification_status === "verified";

      if (!isAdmin && !isVerifiedStudent) {
        router.replace("/login");
        return;
      }

      await loadCourses();
    }

    checkAccess();
  }, [router]);

  async function loadCourses() {
    setLoading(true);
    setMessage("");

    const { data, error } = await supabase
      .from("courses")
      .select("id, course_code, course_name, academic_year, semester")
      .eq("curriculum", "New Curriculum")
      .order("academic_year")
      .order("semester")
      .order("course_code");

    if (error) {
      setMessage(error.message);
    } else {
      setCourses(data || []);
    }

    setLoading(false);
  }

  async function openCourse(course: Course) {
    setSelectedCourse(course);
    setMaterials([]);
    setMaterialsLoading(true);
    setMessage("");

    const { data, error } = await supabase
      .from("materials")
      .select("*")
      .eq("course_id", course.id)
      .eq("status", "approved")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setMaterials(data || []);
    }

    setMaterialsLoading(false);
  }

  function goBack() {
    if (selectedCourse) {
      setSelectedCourse(null);
      setMaterials([]);
    } else if (selectedSemester) {
      setSelectedSemester(null);
    } else {
      setSelectedYear(null);
    }

    setMessage("");
  }

  async function handleLogout() {
    setLoggingOut(true);
    setMessage("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage("Unable to log out. Please try again.");
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  async function downloadMaterial(material: Material) {
    const { data, error } = await supabase.storage
      .from("materials")
      .createSignedUrl(material.file_path, 3600);

    if (error || !data?.signedUrl) {
      setMessage(error?.message || "Unable to download this material.");
      return;
    }

    window.open(data.signedUrl, "_blank");
  }

  const yearCourses = courses.filter(
    (course) => course.academic_year === selectedYear
  );

  const semesterCourses = yearCourses.filter(
    (course) => course.semester === selectedSemester
  );

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-green-950 text-white p-6">
        <div className="max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">
              New Curriculum
            </h1>

            <p className="text-green-200 mt-2">
              Browse academic resources by year, semester and course.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <a href="/" className="hover:text-green-300">
              Home
            </a>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-lg font-bold disabled:opacity-50"
            >
              {loggingOut ? "Logging Out..." : "Logout"}
            </button>
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto p-6">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Academic Course Folders
            </h2>

            <p className="text-gray-600 mt-1">
              Browse courses by academic year and semester.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href="/materials/upload"
              className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold"
            >
              + UPLOAD MATERIAL
            </a>

            <a
              href="/materials/my-uploads"
              className="bg-green-950 hover:bg-green-800 text-white px-6 py-3 rounded-lg font-bold"
            >
              MY UPLOADS
            </a>
          </div>
        </div>

        {message && (
          <p className="text-red-700 mb-4">{message}</p>
        )}

        {loading ? (
          <p className="text-gray-700">Loading course folders...</p>
        ) : (
          <>
            {!selectedYear && (
              <div className="mt-8">
                <h2 className="text-xl font-bold text-green-950 mb-5">
                  Select Academic Year
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[1, 2, 3, 4, 5].map((year) => (
                    <button
                      key={year}
                      onClick={() => setSelectedYear(year)}
                      className="bg-white border border-gray-200 rounded-xl p-8 text-left shadow-sm hover:shadow-md hover:border-green-700 transition"
                    >
                      <div className="text-green-700 text-3xl mb-3">
                        📁
                      </div>

                      <h3 className="text-xl font-bold text-green-950">
                        Year {year}
                      </h3>

                      <p className="text-gray-500 mt-2">
                        {
                          courses.filter(
                            (course) => course.academic_year === year
                          ).length
                        }{" "}
                        course folders
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedYear !== null &&
              selectedSemester === null && (
                <div className="mt-8">
                  <button
                    onClick={goBack}
                    className="text-green-800 font-semibold mb-6 hover:underline"
                  >
                    ← Back to Academic Years
                  </button>

                  <h2 className="text-2xl font-bold text-green-950 mb-5">
                    Year {selectedYear}
                  </h2>

                  <p className="text-gray-600 mb-5">
                    Select a semester to view its course folders.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {["First Semester", "Second Semester"].map(
                      (semester) => (
                        <button
                          key={semester}
                          onClick={() => setSelectedSemester(semester)}
                          className="bg-white border border-gray-200 rounded-xl p-8 text-left shadow-sm hover:shadow-md hover:border-green-700 transition"
                        >
                          <div className="text-green-700 text-3xl mb-3">
                            📂
                          </div>

                          <h3 className="text-xl font-bold text-green-950">
                            {semester}
                          </h3>

                          <p className="text-gray-500 mt-2">
                            {
                              yearCourses.filter(
                                (course) => course.semester === semester
                              ).length
                            }{" "}
                            course folders
                          </p>
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

            {selectedYear !== null &&
              selectedSemester !== null &&
              !selectedCourse && (
                <div className="mt-8">
                  <button
                    onClick={goBack}
                    className="text-green-800 font-semibold mb-6 hover:underline"
                  >
                    ← Back to Semesters
                  </button>

                  <h2 className="text-2xl font-bold text-green-950 mb-2">
                    Year {selectedYear} - {selectedSemester}
                  </h2>

                  {semesterCourses.length === 0 ? (
                    <div className="bg-white p-8 rounded-xl shadow text-center mt-5">
                      <p className="text-gray-600">
                        No course folders have been created for this semester yet.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-6">
                      {semesterCourses.map((course) => (
                        <button
                          key={course.id}
                          onClick={() => openCourse(course)}
                          className="bg-white border border-gray-200 rounded-xl p-6 text-left shadow-sm hover:shadow-md hover:border-green-700 transition"
                        >
                          <div className="text-green-700 text-3xl mb-3">
                            📂
                          </div>

                          <span className="text-sm font-bold text-green-700">
                            {course.course_code}
                          </span>

                          <h3 className="text-lg font-bold text-green-950 mt-2">
                            {course.course_name}
                          </h3>

                          <p className="text-gray-500 text-sm mt-2">
                            Open course folder →
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

            {selectedCourse && (
              <div className="mt-8">
                <button
                  onClick={goBack}
                  className="text-green-800 font-semibold mb-6 hover:underline"
                >
                  ← Back to {selectedSemester}
                </button>

                <h2 className="text-2xl font-bold text-green-950">
                  {selectedCourse.course_code} - {selectedCourse.course_name}
                </h2>

                <p className="text-gray-600 mt-2">
                  Approved academic materials for this course.
                </p>

                {materialsLoading ? (
                  <p className="mt-8">Loading materials...</p>
                ) : materials.length === 0 ? (
                  <div className="mt-8 bg-white p-8 rounded-xl shadow text-center">
                    <p className="text-gray-600">
                      No approved materials are available in this course folder yet.
                    </p>
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-5 mt-8">
                    {materials.map((material) => (
                      <div
                        key={material.id}
                        className="bg-white p-6 rounded-xl shadow"
                      >
                        <h3 className="text-lg font-bold text-gray-900">
                          {material.title}
                        </h3>

                        <p className="text-gray-600 mt-3">
                          {material.description}
                        </p>

                        <button
                          onClick={() => downloadMaterial(material)}
                          className="bg-green-950 hover:bg-green-800 text-white px-5 py-3 rounded-lg mt-5 font-semibold"
                        >
                          Download Material
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <a
          href="/materials"
          className="inline-block mt-8 text-green-900 font-semibold hover:underline"
        >
          ← Back to Academic Materials
        </a>
      </section>
    </main>
  );
}