
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type UserProfile = {
  id: string;
  full_name: string;
  matric_number: string;
  academic_level: string;
  role: string;
  verification_status: string;
};

export default function ManageAdmins() {
  const router = useRouter();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [currentUserId, setCurrentUserId] = useState("");

  async function getToken() {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      throw new Error("Please log in again.");
    }

    return session.access_token;
  }

  async function loadUsers() {
    try {
      setLoading(true);
      setMessage("");

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setCurrentUserId(user.id);

      const token = await getToken();

      const response = await fetch("/api/admin/manage-admins", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load users.");
      }

      setUsers(result.users || []);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function changeRole(
    userId: string,
    action: "promote" | "demote"
  ) {
    const confirmed = window.confirm(
      action === "promote"
        ? "Are you sure you want to make this student an admin?"
        : "Are you sure you want to remove this person's admin privileges?"
    );

    if (!confirmed) return;

    try {
      setProcessing(userId);
      setMessage("");

      const token = await getToken();

      const response = await fetch("/api/admin/manage-admins", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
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
    `${user.full_name} ${user.matric_number}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto">

        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-green-950">
              Manage Admins
            </h1>
            <p className="text-slate-600 mt-2">
              Assign or remove administrator privileges.
            </p>
          </div>

          <button
            onClick={() => router.push("/admin")}
            className="bg-green-950 text-white px-5 py-3 rounded-lg"
          >
            Back to Dashboard
          </button>
        </div>

        {message && (
          <div className="bg-blue-50 text-blue-800 p-4 rounded-lg mb-5">
            {message}
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-4 mb-6">

          <div className="bg-white p-5 rounded-xl shadow-sm">
            <p className="text-slate-500">Total Users</p>
            <h2 className="text-3xl font-bold text-green-950">
              {users.length}
            </h2>
          </div>

          <div className="bg-white p-5 rounded-xl shadow-sm">
            <p className="text-slate-500">Administrators</p>
            <h2 className="text-3xl font-bold text-green-950">
              {users.filter((user) => user.role === "admin").length}
            </h2>
          </div>

          <div className="bg-white p-5 rounded-xl shadow-sm">
            <p className="text-slate-500">Students</p>
            <h2 className="text-3xl font-bold text-green-950">
              {users.filter((user) => user.role === "student").length}
            </h2>
          </div>

        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm">

          <input
            type="text"
            placeholder="Search by name or matric number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-4 py-3 mb-6"
          />

          {loading ? (
            <p className="text-slate-500">Loading users...</p>
          ) : filteredUsers.length === 0 ? (
            <p className="text-slate-500">No users found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b text-slate-500 text-sm">
                    <th className="p-3">Name</th>
                    <th className="p-3">Matric Number</th>
                    <th className="p-3">Level</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="border-b">

                      <td className="p-3 font-medium">
                        {user.full_name}
                      </td>

                      <td className="p-3">
                        {user.matric_number}
                      </td>

                      <td className="p-3">
                        {user.academic_level}
                      </td>

                      <td className="p-3">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            user.role === "admin"
                              ? "bg-green-100 text-green-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>

                      <td className="p-3">
                        {user.verification_status}
                      </td>

                      <td className="p-3">
                        {user.id === currentUserId ? (
                          <span className="text-slate-400 text-sm">
                            Your account
                          </span>
                        ) : user.role === "admin" ? (
                          <button
                            onClick={() =>
                              changeRole(user.id, "demote")
                            }
                            disabled={processing === user.id}
                            className="bg-red-600 text-white px-3 py-2 rounded-lg text-sm disabled:opacity-50"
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
                            className="bg-green-800 text-white px-3 py-2 rounded-lg text-sm disabled:opacity-50"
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

        </div>
      </div>
    </main>
  );
}
