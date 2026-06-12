import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { deletePost, publishPostNow } from "@/lib/posts.functions";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Pencil, Send, Trash2, FileText, ImageIcon, Loader2, PenSquare } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/drafts")({
  head: () => ({ meta: [{ title: "Drafts — Postbird" }] }),
  component: DraftsPage,
});

type Draft = {
  id: string;
  content: string;
  hashtags: string[] | null;
  media_urls: string[] | null;
  updated_at: string | null;
  created_at: string | null;
};

function DraftsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const del = useServerFn(deletePost);
  const publish = useServerFn(publishPostNow);

  const { data: drafts = [], isLoading } = useQuery({
    queryKey: ["drafts"],
    queryFn: async () => {
      const { data } = await supabase
        .from("posts")
        .select("id,content,hashtags,media_urls,updated_at,created_at")
        .eq("status", "draft")
        .order("updated_at", { ascending: false });
      return (data ?? []) as Draft[];
    },
  });

  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => {
      toast.success("Draft deleted");
      qc.invalidateQueries({ queryKey: ["drafts"] });
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pubMut = useMutation({
    mutationFn: (id: string) => publish({ data: { id } }),
    onSuccess: () => {
      toast.success("Published to LinkedIn 🎉");
      qc.invalidateQueries({ queryKey: ["drafts"] });
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Drafts</h1>
          <p className="text-text-muted">Saved posts you haven't scheduled or published yet.</p>
        </div>
        <Button onClick={() => navigate({ to: "/create" })}>
          <PenSquare className="size-4" /> New post
        </Button>
      </div>

      {isLoading ? (
        <div className="grid place-items-center py-20 text-text-muted">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : drafts.length === 0 ? (
        <div className="grid place-items-center gap-3 rounded-2xl border border-dashed border-border-subtle py-20 text-center">
          <FileText className="size-8 text-text-muted" />
          <p className="text-sm text-text-muted">No drafts yet.</p>
          <Button variant="outline" onClick={() => navigate({ to: "/create" })}>
            Create your first post
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {drafts.map((d) => {
            const imageCount = (d.media_urls ?? []).filter(
              (u) => !/\.(pdf|docx?|pptx?|mp4|mov|webm|m4v)$/i.test(u),
            ).length;
            const fileCount = (d.media_urls ?? []).length - imageCount;
            const stamp = d.updated_at ?? d.created_at;
            return (
              <div
                key={d.id}
                className="flex flex-col rounded-2xl border border-border-subtle bg-surface p-5 transition-colors hover:border-accent-indigo/40"
              >
                <button
                  onClick={() => navigate({ to: "/create", search: { draft: d.id } })}
                  className="flex-1 text-left"
                >
                  <p className="line-clamp-5 whitespace-pre-wrap text-sm text-foreground">
                    {d.content?.trim() || (
                      <span className="text-text-muted">(no text — media only)</span>
                    )}
                  </p>
                  {(d.hashtags?.length ?? 0) > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {d.hashtags!.slice(0, 6).map((h) => (
                        <span
                          key={h}
                          className="rounded-full bg-accent-indigo/15 px-2 py-0.5 text-[11px] font-medium text-accent-indigo"
                        >
                          {h.startsWith("#") ? h : `#${h}`}
                        </span>
                      ))}
                    </div>
                  )}
                </button>

                <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-text-muted">
                  <div className="flex items-center gap-3">
                    {imageCount > 0 && (
                      <span className="flex items-center gap-1">
                        <ImageIcon className="size-3.5" /> {imageCount}
                      </span>
                    )}
                    {fileCount > 0 && (
                      <span className="flex items-center gap-1">
                        <FileText className="size-3.5" /> {fileCount}
                      </span>
                    )}
                    {stamp && (
                      <span>{formatDistanceToNow(new Date(stamp), { addSuffix: true })}</span>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => navigate({ to: "/create", search: { draft: d.id } })}
                  >
                    <Pencil className="size-3.5" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => pubMut.mutate(d.id)}
                    disabled={pubMut.isPending}
                  >
                    {pubMut.isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Send className="size-3.5" />
                    )}
                    Send
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="px-2 text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete this draft?</AlertDialogTitle>
                        <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => delMut.mutate(d.id)}
                          className="bg-rose-600 text-white hover:bg-rose-700"
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
