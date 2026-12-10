type AuthErrorLike = { message?: string; code?: string; status?: number } | null | undefined;

/** Seconds Supabase asks us to wait before sending another email, if it said so. */
export function waitSeconds(error: AuthErrorLike): number | null {
  const match = error?.message?.match(/after (\d+) seconds?/i);
  return match ? Number(match[1]) : null;
}

/** Turns Supabase auth errors into plain messages for students. */
export function friendlyAuthError(error: AuthErrorLike): string {
  if (!error) return "Something went wrong. Please try again.";
  const code = error.code ?? "";
  const message = error.message ?? "";
  const wait = waitSeconds(error);

  if (code === "over_email_send_rate_limit" || error.status === 429) {
    return wait
      ? `We just sent you an email. Please wait ${wait} seconds before asking for another one, and check your inbox (and Spam or Promotions) in the meantime.`
      : "Too many emails were requested. Please wait a few minutes, then try again. Check your inbox (and Spam or Promotions) in the meantime.";
  }
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message)) {
    return "Your email address isn't confirmed yet. Open the confirmation link we emailed you, or send a new one below.";
  }
  if (code === "otp_expired" || /invalid or has expired/i.test(message)) {
    return "This link has expired or was replaced by a newer one. Only the link in the newest email works.";
  }
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message)) {
    return "The email or password is incorrect. If you haven't confirmed your email yet, do that first.";
  }
  if (code === "user_already_exists" || /already registered/i.test(message)) {
    return "This email is already registered. Sign in instead, or use Forgot Password on the sign-in page.";
  }
  if (code === "weak_password") {
    return "That password is too weak. Use at least 8 characters with a mix of letters and numbers.";
  }
  if (code === "email_address_invalid" || /invalid.*email|email.*invalid/i.test(message)) {
    return "That email address doesn't look right. Please check it and try again.";
  }
  return message || "Something went wrong. Please try again.";
}
