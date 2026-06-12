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
