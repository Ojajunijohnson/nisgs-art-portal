"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { friendlyAuthError, waitSeconds } from "@/lib/authErrors";

const COOLDOWN_SECONDS = 60;

type Props = {
  /** Email to prefill; the student can still change it. */
  initialEmail?: string;
  /** Start counting down straight away, e.g. right after an email was sent. */
  startCooldown?: boolean;
};

export default function ResendConfirmation({ initialEmail = "", startCooldown = false }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [secondsLeft, setSecondsLeft] = useState(startCooldown ? COOLDOWN_SECONDS : 0);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const handleResend = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (secondsLeft > 0 || sending) return;
    setSending(true);
    setMessage("");
    setIsError(false);

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });

    setSending(false);

    if (error) {
      setIsError(true);
      setMessage(friendlyAuthError(error));
      const wait = waitSeconds(error);
      if (wait) setSecondsLeft(wait);
      return;
    }

    setSecondsLeft(COOLDOWN_SECONDS);
    setMessage(
      "If this email is registered and not yet confirmed, a new link is on its way: open the newest email. Already confirmed? Just sign in, or use Forgot Password if you don't remember your password."
    );
  };

  return (
    <form
      onSubmit={handleResend}
      className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-left"
    >
      <p className="text-sm font-semibold text-green-900">Didn&apos;t get the email, or the link failed?</p>
      <p className="mt-1 text-xs text-gray-700">
        Check Spam and Promotions first. Each new email replaces the link in the previous one, so
        always use the newest email.
      </p>

      <label htmlFor="resend-email" className="sr-only">
        Email address
      </label>
      <input
        id="resend-email"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Your registered email"
        className="mt-3 w-full rounded-lg border border-gray-400 bg-white p-3 text-gray-900"
      />

      <button
        type="submit"
        disabled={sending || secondsLeft > 0 || !email.trim()}
        className="mt-3 w-full rounded-lg bg-green-800 py-3 font-bold text-white transition hover:bg-green-900 disabled:opacity-50"
      >
        {sending
          ? "Sending..."
          : secondsLeft > 0
            ? `Resend available in ${secondsLeft}s`
            : "Resend confirmation email"}
      </button>

      {message && (
        <p
          role="status"
          className={`mt-3 text-center text-sm font-medium ${isError ? "text-red-700" : "text-green-800"}`}
        >
          {message}
        </p>
      )}
    </form>
  );
}
