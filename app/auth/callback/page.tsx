
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { EmailOtpType } from "@supabase/supabase-js";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState(
    "Verifying your authentication link..."
  );

  useEffect(() => {
    let active = true;

    async function handleCallback() {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const tokenHash = url.searchParams.get("token_hash");
      const type = url.searchParams.get("type");

      let error = null;

      if (code) {
        const result = await supabase.auth.exchangeCodeForSession(code);
        error = result.error;
      } else if (tokenHash && type) {
        const result = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: type as EmailOtpType,
        });
        error = result.error;
      } else {
        const hashParams = new URLSearchParams(
          url.hash.substring(1)
        );

        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");

        if (accessToken && refreshToken) {
          const result = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          error = result.error;
        } else {
          if (active) {
            setMessage(
              "This link is invalid or expired. Please request a new link."
            );
          }
          return;
        }
      }

      if (error) {
        if (active) {
          setMessage("Authentication failed: " + error.message);
        }
        return;
      }

      if (!active) return;

      if (type === "recovery") {
        router.replace("/reset-password");
      } else {
        setMessage("Email confirmed successfully!");
        router.replace("/");
      }
    }

    handleCallback();

    return () => {
      active = false;
    };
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
