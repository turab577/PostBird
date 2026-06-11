import { createFileRoute, useRouteContext, useSearch, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { startLinkedInAuth, disconnectLinkedIn } from "@/lib/posts.functions";
import { Button } from "@/components/ui/button";
import { Linkedin } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Postbird" }] }),
  validateSearch: (s: Record<string, unknown>): { linkedin?: string; reason?: string } => {
    const out: { linkedin?: string; reason?: string } = {};
    if (typeof s.linkedin === "string") out.linkedin = s.linkedin;
    if (typeof s.reason === "string") out.reason = s.reason;
    return out;
  },
  component: SettingsPage,
});

function SettingsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = useRouteContext({ from: "/_authenticated" });
  const { linkedin: linkedinResult, reason } = useSearch({ from: "/_authenticated/settings" });
  const startAuth = useServerFn(startLinkedInAuth);
  const disconnect = useServerFn(disconnectLinkedIn);

  const { data: account } = useQuery({
    queryKey: ["linkedin-account", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("social_accounts")
        .select("is_stub,display_name,platform_user_id")
        .eq("user_id", user.id)
        .eq("platform", "linkedin")
        .maybeSingle();
      return data;
    },
  });

  // Surface the OAuth round-trip result, then strip the query params.
  useEffect(() => {
    if (!linkedinResult) return;
    if (linkedinResult === "connected") {
      toast.success("LinkedIn connected");
      qc.invalidateQueries({ queryKey: ["linkedin-account"] });
    } else if (linkedinResult === "error") {
      toast.error(`LinkedIn connection failed: ${reason ?? "unknown error"}`);
    }
    navigate({ to: "/settings", replace: true });
  }, [linkedinResult, reason, navigate, qc]);

  const connectMut = useMutation({
    mutationFn: () => startAuth({}),
    onSuccess: ({ url }) => {
      window.location.href = url;
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const disconnectMut = useMutation({
    mutationFn: () => disconnect({}),
    onSuccess: () => {
      toast.success("Disconnected");
      qc.invalidateQueries({ queryKey: ["linkedin-account"] });
    },
  });

  return (
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-text-muted">Manage your connected accounts.</p>
      </div>

      <div className="max-w-2xl rounded-2xl border border-border-subtle bg-surface p-6">
        <div className="flex items-start gap-4">
          <div className="grid size-12 place-items-center rounded-xl bg-accent-indigo/10">
            <Linkedin className="size-6 text-accent-indigo" />
          </div>
          <div className="flex-1">
            <h2 className="font-semibold">LinkedIn</h2>
            <p className="mt-1 text-sm text-text-muted">
              {account
                ? `Connected as ${account.display_name ?? account.platform_user_id}${
                    account.is_stub ? " (demo mode)" : ""
                  }`
                : "Connect your LinkedIn account to start publishing."}
            </p>
            {account?.is_stub && (
              <p className="mt-2 text-xs text-amber-400">
                Demo account connected. Disconnect and reconnect to switch to a real LinkedIn
                account for live publishing.
              </p>
            )}
          </div>
          <div>
            {account ? (
              <Button variant="outline" onClick={() => disconnectMut.mutate()} disabled={disconnectMut.isPending}>
                Disconnect
              </Button>
            ) : (
              <Button onClick={() => connectMut.mutate()} disabled={connectMut.isPending}>
                {connectMut.isPending ? "Redirecting…" : "Connect LinkedIn"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
