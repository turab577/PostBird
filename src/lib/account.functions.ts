import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// Update the user's profile (display name + headline). Writes the profiles row
// (RLS-scoped via the auth middleware client) — the profiles table is the source of
// truth the UI reads from, so no service-role admin call is needed here.
const UpdateProfileInput = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(120),
  headline: z.string().trim().max(200).nullable().optional(),
});

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => UpdateProfileInput.parse(data))
  .handler(async ({ data, context }) => {
    const { data: profile, error } = await context.supabase
      .from("profiles")
      .update({
        full_name: data.full_name,
        headline: data.headline ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", context.userId)
      .select("full_name,headline,email")
      .single();
    if (error) throw error;
    return profile;
  });

// Set (or clear) the avatar URL on the profile. The file upload itself happens
// client-side directly to Supabase Storage (RLS-scoped to the user's folder); this just
// persists the resulting public URL (or null to remove). Restricted to the project's own
// Supabase storage host so a caller can't point it at an arbitrary external URL.
const SetAvatarInput = z.object({
  avatar_url: z.string().url().max(1000).nullable(),
});

export const setAvatarUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => SetAvatarInput.parse(data))
  .handler(async ({ data, context }) => {
    if (data.avatar_url) {
      const base = (process.env.VITE_SUPABASE_URL ?? "").replace(/\/+$/, "");
      if (!base || !data.avatar_url.startsWith(`${base}/storage/v1/object/public/avatars/`)) {
        throw new Error("Invalid avatar URL.");
      }
    }
    const { data: profile, error } = await context.supabase
      .from("profiles")
      .update({ avatar_url: data.avatar_url, updated_at: new Date().toISOString() })
      .eq("id", context.userId)
      .select("avatar_url")
      .single();
    if (error) throw error;
    return profile;
  });

// Change password. Re-authenticates with the current password on a throwaway client
// (defence in depth — stops a hijacked session from silently changing the password),
// then updates the password through that freshly-authenticated session. No service-role
// key required.
const ChangePasswordInput = z.object({
  current_password: z.string().min(1, "Current password is required"),
  new_password: z.string().min(6, "New password must be at least 6 characters").max(72),
});

export const changePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => ChangePasswordInput.parse(data))
  .handler(async ({ data, context }) => {
    const email = (context.claims.email as string | undefined) ?? null;
    if (!email) throw new Error("Cannot change password: this account has no email/password login.");

    const { createClient } = await import("@supabase/supabase-js");
    const verifyClient = createClient(
      process.env.VITE_SUPABASE_URL!,
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { error: verifyError } = await verifyClient.auth.signInWithPassword({
      email,
      password: data.current_password,
    });
    if (verifyError) throw new Error("Current password is incorrect.");

    const { error } = await verifyClient.auth.updateUser({ password: data.new_password });
    if (error) throw error;

    return { ok: true };
  });

// Permanently delete the account. Requires the user to re-type their current password
// (verified server-side), then removes the auth user via the admin API. Application rows
// in public tables are removed by their ON DELETE CASCADE FKs to auth.users.
const DeleteAccountInput = z.object({
  current_password: z.string().min(1, "Password is required to delete your account"),
});

export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => DeleteAccountInput.parse(data))
  .handler(async ({ data, context }) => {
    const email = (context.claims.email as string | undefined) ?? null;
    if (!email) throw new Error("Cannot verify identity: this account has no email/password login.");

    const { createClient } = await import("@supabase/supabase-js");
    const verifyClient = createClient(
      process.env.VITE_SUPABASE_URL!,
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { error: verifyError } = await verifyClient.auth.signInWithPassword({
      email,
      password: data.current_password,
    });
    if (verifyError) throw new Error("Password is incorrect.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(context.userId);
    if (error) throw error;

    return { ok: true };
  });
