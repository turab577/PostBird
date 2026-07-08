import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

const SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined;

/** True only once a site key is configured — lets callers skip the challenge in dev. */
export const RECAPTCHA_ENABLED = !!SITE_KEY;

type GrecaptchaOptions = {
  sitekey: string;
  theme?: "light" | "dark";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
};

declare global {
  interface Window {
    grecaptcha?: {
      render: (el: HTMLElement, opts: GrecaptchaOptions) => number;
      reset: (id?: number) => void;
    };
    onRecaptchaLoad?: () => void;
  }
}

// Load Google's explicit-render script exactly once, shared across mounts.
let scriptPromise: Promise<void> | null = null;
function loadRecaptchaScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.grecaptcha?.render) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve) => {
    window.onRecaptchaLoad = () => resolve();
    const s = document.createElement("script");
    s.src = "https://www.google.com/recaptcha/api.js?onload=onRecaptchaLoad&render=explicit";
    s.async = true;
    s.defer = true;
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export interface RecaptchaHandle {
  /** Clear the current response so the user must solve the challenge again. */
  reset: () => void;
}

/**
 * Google reCAPTCHA v2 ("I'm not a robot") checkbox. Calls `onChange` with the
 * token when solved, or `null` when it expires/errors. Renders nothing until a
 * site key is present, so sign-up isn't blocked before keys are provisioned.
 */
export const Recaptcha = forwardRef<
  RecaptchaHandle,
  { onChange: (token: string | null) => void; className?: string }
>(function Recaptcha({ onChange, className }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<number | null>(null);

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widgetIdRef.current !== null && window.grecaptcha) {
        window.grecaptcha.reset(widgetIdRef.current);
        onChange(null);
      }
    },
  }));

  useEffect(() => {
    if (!SITE_KEY) return;
    let cancelled = false;
    void loadRecaptchaScript().then(() => {
      if (cancelled || !containerRef.current || widgetIdRef.current !== null) return;
      if (!window.grecaptcha?.render) return;
      widgetIdRef.current = window.grecaptcha.render(containerRef.current, {
        sitekey: SITE_KEY,
        theme: "dark",
        callback: (token) => onChange(token),
        "expired-callback": () => onChange(null),
        "error-callback": () => onChange(null),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [onChange]);

  if (!SITE_KEY) return null;
  return <div ref={containerRef} className={className} />;
});
