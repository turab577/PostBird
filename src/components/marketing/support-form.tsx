import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { submitSupportRequest } from "@/lib/support.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Send, CheckCircle2, Loader2, ImagePlus, X, Paperclip } from "lucide-react";

type Topic = "general" | "billing" | "refund" | "technical" | "partnership" | "other";

type Proof = { filename: string; contentType: string; contentBase64: string; previewUrl: string };

const MAX_FILES = 1;
const MAX_FILE_BYTES = 3 * 1024 * 1024; // 3 MB per image
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

/** Read a File into base64 (without the data: URI prefix). */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

const TOPIC_OPTIONS: { value: Topic; label: string }[] = [
  { value: "general", label: "General enquiry" },
  { value: "billing", label: "Billing question" },
  { value: "refund", label: "Refund request" },
  { value: "technical", label: "Technical issue" },
  { value: "partnership", label: "Partnership" },
  { value: "other", label: "Other" },
];

export function SupportForm({
  source,
  defaultTopic = "general",
}: {
  source: "contact" | "support";
  defaultTopic?: Topic;
}) {
  const submit = useServerFn(submitSupportRequest);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<Topic>(defaultTopic);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [orderId, setOrderId] = useState("");
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [company, setCompany] = useState(""); // honeypot
  const [done, setDone] = useState(false);

  const needsOrder = topic === "refund" || topic === "billing";
  const isRefund = topic === "refund";
  const showProof = topic === "refund" || topic === "billing";

  async function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // allow re-picking the same file
    if (!files.length) return;

    const next: Proof[] = [];
    for (const file of files) {
      if (proofs.length + next.length >= MAX_FILES) {
        toast.error(MAX_FILES === 1 ? "You can attach one image" : `You can attach up to ${MAX_FILES} images`);
        break;
      }
      if (!ALLOWED_TYPES.includes(file.type)) {
        toast.error("Use a PNG, JPG, WebP, or GIF image");
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        toast.error(`${file.name} is over 3 MB`);
        continue;
      }
      try {
        const contentBase64 = await fileToBase64(file);
        next.push({
          filename: file.name,
          contentType: file.type,
          contentBase64,
          previewUrl: URL.createObjectURL(file),
        });
      } catch {
        toast.error(`Could not read ${file.name}`);
      }
    }
    if (next.length) setProofs((prev) => [...prev, ...next]);
  }

  function removeProof(idx: number) {
    setProofs((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  }

  const mut = useMutation({
    mutationFn: () =>
      submit({
        data: {
          name: name.trim(),
          email: email.trim(),
          topic,
          subject: subject.trim(),
          message: message.trim(),
          orderId: orderId.trim(),
          attachments: proofs.map(({ filename, contentType, contentBase64 }) => ({
            filename,
            contentType,
            contentBase64,
          })),
          source,
          company,
        },
      }),
    onSuccess: () => {
      setDone(true);
      toast.success("Message sent — we'll be in touch soon.");
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again."),
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error("Please enter your name");
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return toast.error("Please enter a valid email");
    if (!subject.trim()) return toast.error("Please add a subject");
    if (message.trim().length < 5) return toast.error("Please add a few more details");
    if (isRefund && proofs.length === 0)
      return toast.error("Please attach a screenshot of your subscription as proof");
    mut.mutate();
  }

  if (done) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-accent-emerald/30 bg-gradient-to-br from-accent-emerald/[0.08] via-surface to-surface p-8 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent-emerald/15 text-accent-emerald ring-1 ring-inset ring-accent-emerald/25">
          <CheckCircle2 className="size-7" />
        </div>
        <h3 className="mt-5 text-xl font-bold tracking-tight">Message sent</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          Thanks, {name.split(" ")[0] || "there"} — we've received your message and will reply to{" "}
          <span className="text-foreground">{email}</span> as soon as we can.
        </p>
        <Button
          variant="outline"
          className="mt-6"
          onClick={() => {
            setDone(false);
            setSubject("");
            setMessage("");
            setOrderId("");
            proofs.forEach((p) => URL.revokeObjectURL(p.previewUrl));
            setProofs([]);
          }}
        >
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8"
    >
      <div className="pb-border-glow" />
      <div className="relative space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sf-name">Name</Label>
            <Input
              id="sf-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Rivers"
              maxLength={120}
              autoComplete="name"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sf-email">Email</Label>
            <Input
              id="sf-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              maxLength={200}
              autoComplete="email"
            />
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sf-topic">Topic</Label>
            <Select value={topic} onValueChange={(v) => setTopic(v as Topic)}>
              <SelectTrigger id="sf-topic">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TOPIC_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sf-subject">Subject</Label>
            <Input
              id="sf-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="How can we help?"
              maxLength={160}
            />
          </div>
        </div>

        {needsOrder && (
          <div className="space-y-1.5 duration-200 animate-in fade-in-0 slide-in-from-top-1">
            <Label htmlFor="sf-order">
              Order / subscription reference{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="sf-order"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="Paddle receipt ID or the email on your subscription"
              maxLength={200}
            />
            <p className="text-xs text-muted-foreground">
              Including this helps us find your payment faster.
            </p>
          </div>
        )}

        {showProof && (
          <div className="space-y-2 duration-200 animate-in fade-in-0 slide-in-from-top-1">
            <Label className="flex items-center gap-1.5">
              <Paperclip className="size-3.5" />
              Proof of subscription{" "}
              {isRefund ? (
                <span className="font-normal text-accent-rose">(required)</span>
              ) : (
                <span className="font-normal text-muted-foreground">(optional)</span>
              )}
            </Label>
            <p className="text-xs text-muted-foreground">
              Attach one screenshot of your subscription or payment (e.g. your Paddle receipt). PNG,
              JPG, WebP or GIF, up to 3&nbsp;MB.
            </p>

            <div className="flex flex-wrap gap-3">
              {proofs.map((p, i) => (
                <div
                  key={p.previewUrl}
                  className="group relative size-24 overflow-hidden rounded-xl border border-border-subtle bg-canvas"
                >
                  <img src={p.previewUrl} alt={p.filename} className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeProof(i)}
                    className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-md bg-black/60 text-white opacity-0 backdrop-blur transition-opacity hover:bg-black/80 group-hover:opacity-100"
                    aria-label={`Remove ${p.filename}`}
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}

              {proofs.length < MAX_FILES && (
                <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-subtle bg-canvas/40 text-muted-foreground transition-colors hover:border-accent-indigo/50 hover:text-foreground">
                  <ImagePlus className="size-5" />
                  <span className="text-[11px] font-medium">Add image</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={onPickFiles}
                  />
                </label>
              )}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="sf-message">Message</Label>
          <Textarea
            id="sf-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us what's going on…"
            rows={6}
            maxLength={5000}
            className="resize-none"
          />
        </div>

        {/* Honeypot — hidden from humans */}
        <div aria-hidden className="hidden">
          <label>
            Company
            <input
              tabIndex={-1}
              autoComplete="off"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-4 pt-1">
          <p className="text-xs text-muted-foreground">
            We typically reply within one business day.
          </p>
          <Button
            type="submit"
            disabled={mut.isPending}
            className="pb-shimmer shadow-lg shadow-accent-indigo/30"
          >
            {mut.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Sending…
              </>
            ) : (
              <>
                <Send className="size-4" />
                Send message
              </>
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
