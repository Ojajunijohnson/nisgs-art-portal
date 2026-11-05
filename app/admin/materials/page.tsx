
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Material = {
  id: number;
  title: string;
  course_code: string;
  curriculum: string;
  description: string;
  file_path: string;
  status: string;
  uploader_id: string;
};

export default function ManageMaterials() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [title, setTitle] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [description, setDescription] = useState("");
  const [curriculum, setCurriculum] = useState("Old Curriculum");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function loadMaterials() {
    const { data, error } = await supabase
      .from("materials")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setMaterials((data || []) as Material[]);
    }
  }

  useEffect(() => {
    loadMaterials();
  }, []);

  async function uploadMaterial(e: React.FormEvent) {
    e.preventDefault();

    if (!file) {
      setMessage("Please select a file.");
      return;
    }

    setLoading(true);
    setMessage("");

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setMessage("Please log in again.");
      setLoading(false);
      return;
    }

    const filePath = `${userData.user.id}/${Date.now()}-${file.name}`;

    const { error: uploadError } = await supabase.storage
      .from("materials")
      .upload(filePath, file);

    if (uploadError) {
      setMessage(uploadError.message);
      setLoading(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("materials")
      .insert({
        title,
        course_code: courseCode,
        description,
        curriculum,
        file_path: filePath,
        uploader_id: userData.user.id,
        status: "approved",
      });

    if (insertError) {
      await supabase.storage.from("materials").remove([filePath]);
      setMessage(insertError.message);
      setLoading(false);
      return;
    }

    setMessage("Material uploaded successfully!");

    setTitle("");
    setCourseCode("");
    setDescription("");
    setCurriculum("Old Curriculum");
    setFile(null);

    const fileInput = document.getElementById(
      "material-file"
    ) as HTMLInputElement;

    if (fileInput) fileInput.value = "";

    await loadMaterials();
    setLoading(false);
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
      setMessage(error.message);
      return;
    }

    setMessage(`Material ${status} successfully.`);
    await loadMaterials();
  }

  async function deleteMaterial(material: Material) {
    const confirmed = window.confirm(
      `Delete "${material.title}"?`
    );

    if (!confirmed) return;

    const { error: fileError } = await supabase.storage
      .from("materials")
      .remove([material.file_path]);

    if (fileError) {
      setMessage(fileError.message);
      return;
    }

    const { error } = await supabase
      .from("materials")
      .delete()
      .eq("id", material.id);

    if (error) {
      setMessage(error.message);
      return;
    }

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

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-green-950 text-white p-6">
        <h1 className="text-2xl font-bold">
          Academic Materials
        </h1>
        <p className="text-green-200">
          Upload, review and manage learning resources.
        </p>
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

          <input
            type="text"
            placeholder="Material Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full border p-3 rounded-lg text-gray-900"
          />

          <input
            type="text"
            placeholder="Course Code (e.g. SVY 201)"
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
            required
            className="w-full border p-3 rounded-lg text-gray-900"
          />

          <textarea
            placeholder="Material Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border p-3 rounded-lg text-gray-900"
          />

          <select
            value={curriculum}
            onChange={(e) => setCurriculum(e.target.value)}
            className="w-full border p-3 rounded-lg text-gray-900"
          >
            <option>Old Curriculum</option>
            <option>New Curriculum</option>
          </select>

          <input
            id="material-file"
            type="file"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
            onChange={(e) =>
              setFile(e.target.files?.[0] || null)
            }
            required
            className="w-full border p-3 rounded-lg text-gray-900"
          />

          <button
            type="submit"
            disabled={loading}
            className="bg-green-900 text-white px-6 py-3 rounded-lg font-semibold disabled:opacity-50"
          >
            {loading ? "Uploading..." : "Upload Material"}
          </button>
        </form>

        {message && (
          <p className="mt-4 text-green-800 font-medium">
            {message}
          </p>
        )}

        {/* PENDING SUBMISSIONS */}
        <div className="bg-white p-6 rounded-xl shadow mt-8">
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Pending Submissions ({pendingMaterials.length})
          </h2>

          <p className="text-gray-600 text-sm mb-5">
            Review materials submitted by students before publishing.
          </p>

          {pendingMaterials.length === 0 ? (
            <p className="text-gray-600">
              No pending submissions.
            </p>
          ) : (
            <div className="space-y-4">
              {pendingMaterials.map((material) => (
                <div
                  key={material.id}
                  className="border border-yellow-300 bg-yellow-50 p-4 rounded-lg"
                >
                  <h3 className="font-bold text-gray-900">
                    {material.title}
                  </h3>

                  <p className="text-gray-700 text-sm mt-1">
                    {material.course_code} • {material.curriculum}
                  </p>

                  <p className="text-gray-700 text-sm mt-2">
                    {material.description}
                  </p>

                  <p className="text-gray-500 text-xs mt-2 break-all">
                    Submitted by: {material.uploader_id}
                  </p>

                  <div className="flex gap-3 mt-4 flex-wrap">
                    <button
                      onClick={() =>
                        updateStatus(material, "approved")
                      }
                      className="bg-green-700 text-white px-4 py-2 rounded-lg font-semibold"
                    >
                      Approve
                    </button>

                    <button
                      onClick={() =>
                        updateStatus(material, "rejected")
                      }
                      className="bg-red-600 text-white px-4 py-2 rounded-lg font-semibold"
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
            <p className="text-gray-600">
              No approved materials yet.
            </p>
          ) : (
            <div className="space-y-4">
              {approvedMaterials.map((material) => (
                <div
                  key={material.id}
                  className="border p-4 rounded-lg flex justify-between items-center gap-4 flex-wrap"
                >
                  <div>
                    <h3 className="font-bold text-gray-900">
                      {material.title}
                    </h3>

                    <p className="text-gray-600 text-sm">
                      {material.course_code} • {material.curriculum}
                    </p>
                  </div>

                  <button
                    onClick={() => deleteMaterial(material)}
                    className="bg-red-600 text-white px-4 py-2 rounded-lg"
                  >
                    Delete
                  </button>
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
            <p className="text-gray-600">
              No rejected submissions.
            </p>
          ) : (
            <div className="space-y-4">
              {rejectedMaterials.map((material) => (
                <div
                  key={material.id}
                  className="border border-red-200 p-4 rounded-lg flex justify-between items-center gap-4 flex-wrap"
                >
                  <div>
                    <h3 className="font-bold text-gray-900">
                      {material.title}
                    </h3>

                    <p className="text-gray-600 text-sm">
                      {material.course_code} • {material.curriculum}
                    </p>
                  </div>

                  <button
                    onClick={() => deleteMaterial(material)}
                    className="bg-red-600 text-white px-4 py-2 rounded-lg"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </section>
    </main>
  );
}
