"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AppShell, { EmptyState } from "@/components/AppShell";
import { SearchIcon, UsersIcon } from "@/components/icons";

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
    // Let the saved sign-in load first, then fetch the list.
    let active = true;
    supabase.auth.getSession().then(() => {
      if (active) loadUsers();
    });
    return () => {
      active = false;
    };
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

  const stats = [
    { label: "Registered users", value: users.length },
    { label: "Administrators", value: adminCount },
    { label: "Students", value: studentCount },
  ];

  return (
    <AppShell
      title="Administrators"
      subtitle="Promote students to administrators or remove admin access."
      back="/admin"
      actions={
        <button onClick={loadUsers} disabled={loading} className="btn btn-secondary">
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      }
    >
      <div className="space-y-6">
        {message && (
          <p className={`notice ${isError ? "notice-error" : "notice-success"}`}>{message}</p>
        )}

        <section aria-label="Overview" className="grid grid-cols-3 gap-3">
          {stats.map(({ label, value }) => (
            <div key={label} className="card p-4">
              <span className="block text-2xl font-extrabold leading-none">
                {loading ? "–" : value}
              </span>
              <span className="mt-1 block text-xs font-semibold text-muted">{label}</span>
            </div>
          ))}
        </section>

        <div className="relative">
          <SearchIcon size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            placeholder="Search by name or matric number"
            aria-label="Search users"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-12"
          />
        </div>

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-20" />
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={<UsersIcon size={28} />}
            title={users.length === 0 ? "No registered users were returned." : "No users match your search."}
          >
            Try refreshing the list or changing your search.
          </EmptyState>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {filteredUsers.map((user) => {
              const isAdmin = user.role === "admin";
              const status = user.verification_status || "unknown";
              return (
                <li key={user.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand-ink">
                    {(user.full_name || "?").trim().charAt(0).toUpperCase()}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-bold">
                      <span className="break-words">{user.full_name || "Name unavailable"}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide ${
                          isAdmin ? "bg-amber-400 text-amber-950" : "bg-surface-2 text-muted"
                        }`}
                      >
                        {isAdmin ? "Admin" : "Student"}
                      </span>
                      {status !== "verified" && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold capitalize ${
                            status === "rejected" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"
                          }`}
                        >
                          {status}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {user.matric_number || "No matric number"}
                      {user.academic_level ? ` · ${user.academic_level}` : ""}
                    </p>
                  </div>

                  {user.id === currentUserId ? (
                    <span className="text-sm font-semibold text-muted">Your account</span>
                  ) : isAdmin ? (
                    <button
                      onClick={() => changeRole(user.id, "demote")}
                      disabled={processing === user.id}
                      className="btn border border-danger/40 px-4 py-2 text-danger hover:bg-danger-soft"
                    >
                      {processing === user.id ? "Processing..." : "Remove admin"}
                    </button>
                  ) : (
                    <button
                      onClick={() => changeRole(user.id, "promote")}
                      disabled={processing === user.id}
                      className="btn btn-soft px-4 py-2"
                    >
                      {processing === user.id ? "Processing..." : "Make admin"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
