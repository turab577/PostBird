import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

/* ---------------------------------------------------------------------------
 * usePortal — mounts a detached <div> on <body> and returns it so children can
 * be rendered outside the normal DOM tree via createPortal. SSR-safe: the node
 * is created in an effect, so it's null during the server render.
 * ------------------------------------------------------------------------- */
export function usePortal(): HTMLElement | null {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const el = document.createElement("div");
    el.setAttribute("data-portal", "confirm");
    document.body.appendChild(el);
    setContainer(el);
    return () => {
      document.body.removeChild(el);
    };
  }, []);
  return container;
}

type ConfirmInput = {
  type?: "text" | "password";
  label?: string;
  placeholder?: string;
  autoComplete?: string;
  /** When set, Confirm stays disabled until the trimmed value matches (case-insensitive). */
  mustMatch?: string;
};

export type ConfirmOptions = {
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" paints the icon + confirm button in the destructive (rose) palette. */
  tone?: "default" | "danger";
  icon?: LucideIcon;
  input?: ConfirmInput;
  /**
   * Runs when the user confirms. If it rejects, the error message is shown
   * inline and the modal stays open; if it resolves, the modal closes and the
   * `confirm()` promise fulfils with `true`. Receives the typed input value.
   */
  onConfirm?: (value: string) => void | Promise<void>;
};

type ConfirmContextValue = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

/** Imperative confirm dialog. `await confirm({...})` resolves true if confirmed. */
export function useConfirm(): ConfirmContextValue {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used within <ConfirmProvider>");
  return ctx;
}

type ActiveRequest = {
  options: ConfirmOptions;
  resolve: (confirmed: boolean) => void;
};

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const portal = usePortal();
  const [request, setRequest] = useState<ActiveRequest | null>(null);
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = useCallback<ConfirmContextValue>((options) => {
    return new Promise<boolean>((resolve) => {
      setValue("");
      setError(null);
      setPending(false);
      setRequest({ options, resolve });
    });
  }, []);

  const close = useCallback((confirmed: boolean) => {
    setRequest((cur) => {
      cur?.resolve(confirmed);
      return null;
    });
  }, []);

  const handleCancel = useCallback(() => {
    if (pending) return;
    close(false);
  }, [pending, close]);

  const handleConfirm = useCallback(async () => {
    if (!request) return;
    const { onConfirm } = request.options;
    if (!onConfirm) {
      close(true);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await onConfirm(value);
      setPending(false);
      close(true);
    } catch (err: unknown) {
      setPending(false);
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }, [request, value, close]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {portal &&
        request &&
        createPortal(
          <ConfirmDialog
            options={request.options}
            value={value}
            onValueChange={setValue}
            pending={pending}
            error={error}
            onCancel={handleCancel}
            onConfirm={handleConfirm}
          />,
          portal,
        )}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({
  options,
  value,
  onValueChange,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  options: ConfirmOptions;
  value: string;
  onValueChange: (v: string) => void;
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const danger = options.tone === "danger";
  const Icon = options.icon ?? (danger ? AlertTriangle : undefined);
  const initialFocusRef = useRef<HTMLInputElement | HTMLButtonElement>(null);

  // Lock body scroll while open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // ESC to cancel; focus the input (or confirm button) on open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => initialFocusRef.current?.focus(), 0);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [onCancel]);

  const InputField = options.input?.type === "text" ? Input : PasswordInput;
  const matchOk =
    !options.input?.mustMatch ||
    value.trim().toLowerCase() === options.input.mustMatch.trim().toLowerCase();
  const confirmDisabled = pending || (!!options.input && (!value.trim() || !matchOk));

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm duration-200 animate-in fade-in-0"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        className={
          "relative w-full max-w-md overflow-hidden rounded-2xl border bg-surface shadow-2xl duration-200 animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 " +
          (danger ? "border-accent-rose/30" : "border-border-subtle")
        }
      >
        {/* tone glow */}
        <div
          aria-hidden
          className={
            "pointer-events-none absolute -right-12 -top-12 size-40 rounded-full blur-3xl " +
            (danger ? "bg-accent-rose/20" : "bg-accent-indigo/20")
          }
        />
        <div className="relative p-6">
          <div className="flex items-start gap-4">
            {Icon && (
              <span
                className={
                  "flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset " +
                  (danger
                    ? "bg-accent-rose/10 text-accent-rose ring-accent-rose/20"
                    : "bg-accent-indigo/10 text-accent-indigo ring-accent-indigo/20")
                }
              >
                <Icon className="size-5" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold leading-tight tracking-tight text-foreground">
                {options.title}
              </h2>
              {options.description && (
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {options.description}
                </p>
              )}
            </div>
          </div>

          {options.input && (
            <div className="mt-5 space-y-1.5">
              {options.input.label && <Label htmlFor="confirm-input">{options.input.label}</Label>}
              <InputField
                id="confirm-input"
                ref={initialFocusRef as React.Ref<HTMLInputElement>}
                autoComplete={options.input.autoComplete}
                placeholder={options.input.placeholder}
                value={value}
                onChange={(e) => onValueChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !confirmDisabled) onConfirm();
                }}
              />
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-accent-rose/30 bg-accent-rose/10 p-2.5 text-xs text-accent-rose">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-6 flex justify-end gap-2.5">
            <Button variant="outline" onClick={onCancel} disabled={pending}>
              {options.cancelLabel ?? "Cancel"}
            </Button>
            <Button
              ref={options.input ? undefined : (initialFocusRef as React.Ref<HTMLButtonElement>)}
              variant={danger ? "destructive" : "default"}
              onClick={onConfirm}
              disabled={confirmDisabled}
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              {options.confirmLabel ?? "Confirm"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
