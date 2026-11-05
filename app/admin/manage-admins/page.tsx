
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type UserProfile = {
  id: string;
  full_name: string | null;
  matric_number: string | null;
  academic_level: string | null;
  role: string;
  verification_status: string | null;
};

export default function ManageAdmins() {
  const router = useRouter();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [currentUserId, setCurrentUserId] = useState("");

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");
      setIsError(false);

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session) {
        router.replace("/login");
        return;
      }

      setCurrentUserId(session.user.id);

      const response = await fetch("/api/admin/manage-admins", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load users.");
      }

      setUsers(result.users || []);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while loading users."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function changeRole(
    userId: string,
    action: "promote" | "demote"
  ) {
    const confirmed = window.confirm(
      action === "promote"
        ? "Are you sure you want to make this student an administrator?"
        : "Are you sure you want to remove this person's administrator privileges?"
    );

    if (!confirmed) return;

    try {
      setProcessing(userId);
      setMessage("");
      setIsError(false);

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/login");
        return;
      }

      const response = await fetch("/api/admin/manage-admins", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ userId, action }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update user.");
      }

      setMessage(result.message);
      await loadUsers();
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setProcessing(null);
    }
  }

  const filteredUsers = users.filter((user) =>
    `${user.full_name || ""} ${user.matric_number || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const adminCount = users.filter(
    (user) => user.role === "admin"
  ).length;

  const studentCount = users.filter(
    (user) => user.role === "student"
  ).length;

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 sm:px-6">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-950">
              Manage Administrators
            </h1>

            <p className="text-slate-700 mt-2">
              View registered users and manage administrator access.
            </p>
          </div>

          <button
            onClick={() => router.push("/admin")}
            className="bg-green-950 hover:bg-green-900 text-white font-semibold px-5 py-3 rounded-lg transition"
          >
            Back to Dashboard
          </button>
        </div>

        {/* Message */}
        {message && (
          <div
            className={`p-4 rounded-lg mb-6 font-medium ${
              isError
                ? "bg-red-100 text-red-900 border border-red-300"
                : "bg-green-100 text-green-900 border border-green-300"
            }`}
          >
            {message}
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">

          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <p className="text-slate-700 font-semibold">
              Total Registered Users
            </p>
            <h2 className="text-3xl font-extrabold text-slate-950 mt-2">
              {users.length}
            </h2>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <p className="text-slate-700 font-semibold">
              Administrators
            </p>
            <h2 className="text-3xl font-extrabold text-green-900 mt-2">
              {adminCount}
            </h2>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <p className="text-slate-700 font-semibold">
              Students
            </p>
            <h2 className="text-3xl font-extrabold text-slate-950 mt-2">
              {studentCount}
            </h2>
          </div>

        </div>

        {/* User List */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 sm:p-7">

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">

            <div>
              <h2 className="text-xl font-bold text-slate-950">
                Registered Users
              </h2>

              <p className="text-slate-700 text-sm mt-1">
                Promote students to administrators or remove admin access.
              </p>
            </div>

            <button
              onClick={loadUsers}
              disabled={loading}
              className="bg-slate-200 hover:bg-slate-300 text-slate-950 font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "Refresh List"}
            </button>

          </div>

          {/* Search */}
          <input
            type="text"
            placeholder="Search by name or matric number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full border-2 border-slate-300 rounded-lg px-4 py-3 mb-6 text-slate-950 bg-white placeholder:text-slate-500 focus:outline-none focus:border-green-700"
          />

          {loading ? (
            <div className="py-12 text-center">
              <p className="text-slate-700 font-medium">
                Loading registered users...
              </p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-slate-800 font-semibold">
                {users.length === 0
                  ? "No registered users were returned."
                  : "No users match your search."}
              </p>
              <p className="text-slate-600 text-sm mt-2">
                Try refreshing the list or changing your search.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left border-collapse">

                <thead>
                  <tr className="bg-slate-100 border-b-2 border-slate-300">
                    <th className="p-4 text-slate-900 font-bold">Name</th>
                    <th className="p-4 text-slate-900 font-bold">Matric Number</th>
                    <th className="p-4 text-slate-900 font-bold">Level</th>
                    <th className="p-4 text-slate-900 font-bold">Role</th>
                    <th className="p-4 text-slate-900 font-bold">Status</th>
                    <th className="p-4 text-slate-900 font-bold">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-slate-200 hover:bg-slate-50"
                    >

                      <td className="p-4 text-slate-950 font-semibold">
                        {user.full_name || "Name unavailable"}
                      </td>

                      <td className="p-4 text-slate-800">
                        {user.matric_number || "Not provided"}
                      </td>

                      <td className="p-4 text-slate-800">
                        {user.academic_level || "Not provided"}
                      </td>

                      <td className="p-4">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                            user.role === "admin"
                              ? "bg-green-100 text-green-900"
                              : "bg-slate-200 text-slate-900"
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>

                      <td className="p-4">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                            user.verification_status === "verified"
                              ? "bg-green-100 text-green-900"
                              : user.verification_status === "rejected"
                              ? "bg-red-100 text-red-900"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {user.verification_status || "Unknown"}
                        </span>
                      </td>

                      <td className="p-4">
                        {user.id === currentUserId ? (
                          <span className="text-slate-600 text-sm font-semibold">
                            Your account
                          </span>
                        ) : user.role === "admin" ? (
                          <button
                            onClick={() =>
                              changeRole(user.id, "demote")
                            }
                            disabled={processing === user.id}
                            className="bg-red-700 hover:bg-red-800 text-white px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
                          >
                            {processing === user.id
                              ? "Processing..."
                              : "Remove Admin"}
                          </button>
                        ) : (
                          <button
                            onClick={() =>
                              changeRole(user.id, "promote")
                            }
                            disabled={processing === user.id}
                            className="bg-green-800 hover:bg-green-900 text-white px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
                          >
                            {processing === user.id
                              ? "Processing..."
                              : "Make Admin"}
                          </button>
                        )}
                      </td>

                    </tr>
                  ))}
                </tbody>

              </table>
            </div>
          )}

        </section>

      </div>
    </main>
  );
}
