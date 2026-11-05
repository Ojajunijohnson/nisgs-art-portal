
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Confirming your email address...");

  useEffect(() => {
    const confirmEmail = async () => {
      const code = new URLSearchParams(window.location.search).get("code");

      if (!code) {
        setMessage("Confirmation link is invalid or has expired.");
        return;
      }

      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        setMessage("Email confirmation failed: " + error.message);
        return;
      }

      setMessage("Email confirmed! Welcome to NISGS ART.");

      router.replace("/");
    };

    confirmEmail();
  }, [router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="bg-white rounded-xl shadow-lg p-8 text-center max-w-md w-full">
        <h1 className="text-2xl font-bold text-green-900 mb-4">
          NISGS ART
        </h1>
        <p className="text-gray-700">{message}</p>
      </div>
    </main>
  );
}
