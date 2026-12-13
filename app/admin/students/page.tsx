"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fetchAllRows } from "@/lib/fetchAll";

type Student = {
  id: string;
  full_name: string;
  matric_number: string;
  email?: string;
  academic_level: string;
  verification_status: string;
};

export default function StudentVerification() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function loadStudents() {
    setLoading(true);

    const { data, error } = await fetchAllRows<Student>((from, to) =>
      supabase
        .from("profiles")
        .select("id, full_name, matric_number, academic_level, verification_status")
        .eq("role", "student")
        .order("full_name")
        .order("id")
        .range(from, to)
    );

    if (error) {
      setMessage(error.message);
    } else {
      setStudents(data || []);
    }

    setLoading(false);
  }

  async function updateStatus(
    studentId: string,
    status: "verified" | "rejected"
  ) {
    const { error } = await supabase
      .from("profiles")
      .update({ verification_status: status })
      .eq("id", studentId);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage(
      status === "verified"
        ? "Student approved successfully!"
        : "Student registration rejected."
    );

    loadStudents();
  }

  useEffect(() => {
    loadStudents();
  }, []);

  const pendingStudents = students.filter(
    (student) => student.verification_status === "pending"
  );

  return (
    <main className="min-h-screen bg-gray-100">

      <header className="bg-green-950 text-white p-6">
        <h1 className="text-2xl font-bold">
          Student Verification
        </h1>
        <p className="text-green-200">
          Review and manage student registrations.
        </p>
      </header>

      <section className="max-w-7xl mx-auto p-6">

        <div className="bg-white p-5 rounded-xl shadow mb-6">
          <h2 className="text-lg font-bold text-gray-900">
            Pending Applications
          </h2>
          <p className="text-3xl font-bold text-green-900 mt-2">
            {pendingStudents.length}
          </p>
        </div>

        {message && (
          <p className="mb-4 text-green-800 font-medium">
            {message}
          </p>
        )}

        {loading ? (
          <p className="text-gray-700">Loading students...</p>
        ) : pendingStudents.length === 0 ? (
          <div className="bg-white p-8 rounded-xl shadow text-center">
            <p className="text-gray-600">
              No pending student applications.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow overflow-x-auto">

            <table className="w-full text-left">
              <thead className="bg-green-950 text-white">
                <tr>
                  <th className="p-4">Full Name</th>
                  <th className="p-4">Matric Number</th>
                  <th className="p-4">Level</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Action</th>
                </tr>
              </thead>

              <tbody>
                {pendingStudents.map((student) => (
                  <tr key={student.id} className="border-b">
                    <td className="p-4 text-gray-900">
                      {student.full_name}
                    </td>

                    <td className="p-4 text-gray-900">
                      {student.matric_number}
                    </td>

                    <td className="p-4 text-gray-900">
                      {student.academic_level} Level
                    </td>

                    <td className="p-4">
                      <span className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full text-sm">
                        Pending
                      </span>
                    </td>

                    <td className="p-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            updateStatus(student.id, "verified")
                          }
                          className="bg-green-700 text-white px-3 py-2 rounded-lg"
                        >
                          Approve
                        </button>

                        <button
                          onClick={() =>
                            updateStatus(student.id, "rejected")
                          }
                          className="bg-red-600 text-white px-3 py-2 rounded-lg"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

          </div>
        )}

      </section>
    </main>
  );
}