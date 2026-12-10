"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { friendlyAuthError } from "@/lib/authErrors";
import ResendConfirmation from "@/components/ResendConfirmation";
import type { EmailOtpType } from "@supabase/supabase-js";

type Status = "working" | "failed" | "done";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("working");
  const [message, setMessage] = useState("Verifying your authentication link...");
  const [isRecovery, setIsRecovery] = useState(false);

  useEffect(() => {
    let active = true;

    async function handleCallback() {
      const url = new URL(window.location.href);
      const hashParams = new URLSearchParams(url.hash.substring(1));
      const param = (name: string) => url.searchParams.get(name) ?? hashParams.get(name);

      const type = param("type");
      setIsRecovery(type === "recovery");

      const fail = (text: string) => {
        if (!active) return;
        setStatus("failed");
        setMessage(text);
      };

      // Supabase sends people back here with error details when a link is
      // expired, already used or replaced by a newer email.
      const errorCode = param("error_code");
      const errorDescription = param("error_description");
      if (errorCode || param("error")) {
        fail(friendlyAuthError({ code: errorCode ?? undefined, message: errorDescription ?? undefined }));
        return;
      }

      const code = url.searchParams.get("code");
      const tokenHash = url.searchParams.get("token_hash");
      let error = null;

      if (code) {
        error = (await supabase.auth.exchangeCodeForSession(code)).error;
      } else if (tokenHash && type) {
        error = (await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType })).error;
      } else {
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        if (!accessToken || !refreshToken) {
          fail(friendlyAuthError({ code: "otp_expired" }));
          return;
        }
        error = (await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })).error;
      }

      if (error) {
        fail(friendlyAuthError(error));
        return;
      }

      if (!active) return;

      if (type === "recovery") {
        router.replace("/reset-password");
      } else {
        setStatus("done");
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
    <main className="min-h-screen flex items-center justify-center bg-gray-100 px-4 py-12">
      <div className="bg-white rounded-xl shadow-lg p-8 text-center max-w-md w-full">
        <h1 className="text-2xl font-bold text-green-900 mb-4">NISGS ART</h1>
        <p className={status === "failed" ? "text-red-700 font-medium" : "text-gray-700"}>{message}</p>

        {status === "failed" &&
          (isRecovery ? (
            <p className="mt-4 text-sm text-gray-700">
              Go back to{" "}
              <Link href="/login" className="font-bold text-green-800 hover:underline">
                Sign in
              </Link>{" "}
              and tap Forgot Password to get a new reset link.
            </p>
          ) : (
            <>
              <ResendConfirmation />
              <p className="mt-4 text-sm text-gray-700">
                Already confirmed?{" "}
                <Link href="/login" className="font-bold text-green-800 hover:underline">
                  Sign in
                </Link>
              </p>
            </>
          ))}
      </div>
    </main>
  );
}
