"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fetchAllRows } from "@/lib/fetchAll";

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
    loadCourses();
    loadMaterials();
  }, []);

  const availableCourses = courses.filter(
    (course) =>
      course.curriculum === curriculum &&
      course.academic_year === Number(academicYear) &&
      course.semester === semester
  );

  useEffect(() => {
    setCourseId("");
  }, [curriculum, academicYear, semester]);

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

      const { error: uploadError } = await supabase.storage
        .from("materials")
        .upload(filePath, file);

      if (uploadError) {
        throw uploadError;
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
        await supabase.storage.from("materials").remove([filePath]);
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
    const { data, error } = await supabase.storage
      .from("materials")
      .createSignedUrl(material.file_path, 3600);

    if (error || !data?.signedUrl) {
      setMessageType("error");
      setMessage(error?.message || "Unable to open this material.");
      return;
    }

    window.open(data.signedUrl, "_blank");
  }

  async function deleteMaterial(material: Material) {
    const confirmed = window.confirm(
      `Delete "${material.title}" permanently?`
    );

    if (!confirmed) return;

    const { error: fileError } = await supabase.storage
      .from("materials")
      .remove([material.file_path]);

    if (fileError) {
      setMessageType("error");
      setMessage(fileError.message);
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

  function MaterialDetails({ material }: { material: Material }) {
    const course = getCourse(material);

    return (
      <div className="mt-3 text-sm text-gray-700 space-y-1">
        <p>
          <strong>Course:</strong>{" "}
          {course
            ? `${course.course_code} - ${course.course_name}`
            : material.course_code || "Not specified"}
        </p>

        {course ? (
          <>
            <p>
              <strong>Curriculum:</strong> {course.curriculum}
            </p>
            <p>
              <strong>Academic Year:</strong> Year {course.academic_year}
            </p>
            <p>
              <strong>Semester:</strong> {course.semester}
            </p>
            <p className="text-green-800 font-semibold">
              <strong>Course Folder:</strong> Linked successfully
            </p>
          </>
        ) : (
          <p className="text-red-700 font-semibold">
            Course folder not linked. This may be an older material.
          </p>
        )}

        <p>
          <strong>Description:</strong>{" "}
          {material.description || "No description provided."}
        </p>

        <p className="text-gray-500 text-xs break-all">
          Submitted by: {material.uploader_id}
        </p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-green-950 text-white p-6">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-2xl font-bold">
            Academic Materials Management
          </h1>

          <p className="text-green-200 mt-2">
            Upload, preview, review and manage learning resources.
          </p>

          <a
            href="/admin"
            className="inline-block mt-4 text-white hover:text-green-300"
          >
            ← Back to Admin Dashboard
          </a>
        </div>
      </header>

      <section className="max-w-6xl mx-auto p-6">

        {/* ADMIN UPLOAD FORM */}
        <form
          onSubmit={uploadMaterial}
          className="bg-white p-6 rounded-xl shadow space-y-4"
        >
          <h2 className="text-xl font-bold text-gray-900">
            Upload New Material
          </h2>

          <div>
            <label className="block font-semibold mb-2 text-gray-900">
              Material Title
            </label>

            <input
              type="text"
              placeholder="e.g. Introduction to Surveying"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full border p-3 rounded-lg text-gray-900"
            />
          </div>

          <div>
            <label className="block font-semibold mb-2 text-gray-900">
              Curriculum
            </label>

            <select
              value={curriculum}
              onChange={(e) => setCurriculum(e.target.value)}
              className="w-full border p-3 rounded-lg text-gray-900"
            >
              <option value="Old Curriculum">Old Curriculum</option>
              <option value="New Curriculum">New Curriculum</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-2 text-gray-900">
              Academic Year
            </label>

            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full border p-3 rounded-lg text-gray-900"
            >
              {[1, 2, 3, 4, 5].map((year) => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-2 text-gray-900">
              Semester
            </label>

            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full border p-3 rounded-lg text-gray-900"
            >
              <option value="First Semester">First Semester</option>
              <option value="Second Semester">Second Semester</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-2 text-gray-900">
              Select Existing Course Folder
            </label>

            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              required
              disabled={coursesLoading || availableCourses.length === 0}
              className="w-full border p-3 rounded-lg text-gray-900 disabled:bg-gray-100"
            >
              <option value="">
                {coursesLoading
                  ? "Loading course folders..."
                  : availableCourses.length === 0
                  ? "No course folders found for this selection"
                  : "Choose a course folder"}
              </option>

              {availableCourses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.course_code} - {course.course_name}
                </option>
              ))}
            </select>

            {availableCourses.length === 0 && !coursesLoading && (
              <p className="text-red-600 text-sm mt-2">
                No matching course folder exists. Create it first under Admin
                Course Management.
              </p>
            )}
          </div>

          <div>
            <label className="block font-semibold mb-2 text-gray-900">
              Material Description
            </label>

            <textarea
              placeholder="Material Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full border p-3 rounded-lg text-gray-900"
            />
          </div>

          <div>
            <label className="block font-semibold mb-2 text-gray-900">
              Select File
            </label>

            <input
              id="material-file"
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
              className="w-full border p-3 rounded-lg text-gray-900"
            />

            <p className="text-sm text-gray-600 mt-2">
              PDF, Word, PowerPoint or Excel. Maximum size: 50MB.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || coursesLoading || availableCourses.length === 0}
            className="bg-green-900 hover:bg-green-800 text-white px-6 py-3 rounded-lg font-semibold disabled:opacity-50"
          >
            {loading ? "Uploading..." : "Upload and Publish Material"}
          </button>
        </form>

        {message && (
          <p
            className={`mt-4 p-4 rounded-lg font-medium ${
              messageType === "success"
                ? "bg-green-100 text-green-900"
                : "bg-red-100 text-red-900"
            }`}
          >
            {message}
          </p>
        )}

        {/* PENDING SUBMISSIONS */}
        <div className="bg-white p-6 rounded-xl shadow mt-8">
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Pending Submissions ({pendingMaterials.length})
          </h2>

          <p className="text-gray-600 text-sm mb-5">
            Preview student submissions and check their course details before
            approving or rejecting them.
          </p>

          {pendingMaterials.length === 0 ? (
            <p className="text-gray-600">No pending submissions.</p>
          ) : (
            <div className="space-y-4">
              {pendingMaterials.map((material) => (
                <div
                  key={material.id}
                  className="border border-yellow-300 bg-yellow-50 p-5 rounded-lg"
                >
                  <h3 className="font-bold text-gray-900 text-lg">
                    {material.title}
                  </h3>

                  <MaterialDetails material={material} />

                  <div className="flex gap-3 mt-5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => openMaterialFile(material)}
                      className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-lg font-semibold"
                    >
                      Preview / Download
                    </button>

                    <button
                      type="button"
                      onClick={() => updateStatus(material, "approved")}
                      className="bg-green-700 hover:bg-green-800 text-white px-4 py-2 rounded-lg font-semibold"
                    >
                      Approve
                    </button>

                    <button
                      type="button"
                      onClick={() => updateStatus(material, "rejected")}
                      className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* APPROVED MATERIALS */}
        <div className="bg-white p-6 rounded-xl shadow mt-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            Approved Materials ({approvedMaterials.length})
          </h2>

          {approvedMaterials.length === 0 ? (
            <p className="text-gray-600">No approved materials yet.</p>
          ) : (
            <div className="space-y-4">
              {approvedMaterials.map((material) => (
                <div
                  key={material.id}
                  className="border p-5 rounded-lg"
                >
                  <h3 className="font-bold text-gray-900 text-lg">
                    {material.title}
                  </h3>

                  <MaterialDetails material={material} />

                  <div className="flex gap-3 mt-4 flex-wrap">
                    <button
                      type="button"
                      onClick={() => openMaterialFile(material)}
                      className="bg-blue-700 text-white px-4 py-2 rounded-lg"
                    >
                      View / Download
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteMaterial(material)}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* REJECTED MATERIALS */}
        <div className="bg-white p-6 rounded-xl shadow mt-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            Rejected Submissions ({rejectedMaterials.length})
          </h2>

          {rejectedMaterials.length === 0 ? (
            <p className="text-gray-600">No rejected submissions.</p>
          ) : (
            <div className="space-y-4">
              {rejectedMaterials.map((material) => (
                <div
                  key={material.id}
                  className="border border-red-200 p-5 rounded-lg"
                >
                  <h3 className="font-bold text-gray-900 text-lg">
                    {material.title}
                  </h3>

                  <MaterialDetails material={material} />

                  <div className="flex gap-3 mt-4 flex-wrap">
                    <button
                      type="button"
                      onClick={() => openMaterialFile(material)}
                      className="bg-blue-700 text-white px-4 py-2 rounded-lg"
                    >
                      View / Download
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteMaterial(material)}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}