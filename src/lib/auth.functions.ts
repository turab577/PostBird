import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Public (no auth) — checks whether an email is registered before we send a
// password reset, so the UI can show a real "no account" error. Uses the admin
// client to read profiles (RLS-bypassed); profiles.email is populated for every
// account by the handle_new_user trigger.
export const checkEmailRegistered = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ email: z.string().email() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .ilike("email", data.email)
      .limit(1);
    if (error) throw new Error(error.message);
    return { exists: (rows?.length ?? 0) > 0 };
  });

// Verifies a Google reCAPTCHA v2 token server-side before we allow a sign-up.
// The secret key never reaches the browser. If RECAPTCHA_SECRET_KEY is not set
// (e.g. local dev before keys are provisioned), verification is skipped so the
// flow still works — the challenge is only enforced once the secret is present.
export const verifyRecaptcha = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ token: z.string().default("") }).parse(data))
  .handler(async ({ data }) => {
    const secret = process.env.RECAPTCHA_SECRET_KEY;
    if (!secret) return { ok: true, skipped: true };

    if (!data.token) throw new Error("Please complete the reCAPTCHA challenge.");

    const body = new URLSearchParams({ secret, response: data.token });
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const result = (await res.json()) as { success?: boolean };
    if (!result.success) {
      throw new Error("reCAPTCHA verification failed. Please try again.");
    }
    return { ok: true, skipped: false };
  });
