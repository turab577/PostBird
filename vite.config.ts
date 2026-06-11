// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  // Force the nitro deploy plugin on with the Vercel preset. Without an explicit
  // `nitro` option, the Lovable config skips nitro entirely outside its sandbox,
  // so a Vercel build emits no server runtime → every route 404s. Preset "vercel"
  // writes Build Output API v3 to `.vercel/output`, which Vercel auto-detects.
  nitro: { preset: "vercel" },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    build: {
      rollupOptions: {
        output: {
          // Split heavy vendors out of the main entry so the public landing page
          // (which never touches supabase/charts) doesn't download them.
          manualChunks(id: string) {
            if (!id.includes("node_modules")) return;
            // Supabase is only used on authenticated pages — keep it out of the
            // public landing entry. Other vendors are left in the default chunking
            // (splitting them added round trips that hurt Speed Index on slow 4G).
            if (id.includes("@supabase") || id.includes("@lovable.dev/cloud-auth"))
              return "vendor-supabase";
          },
        },
      },
    },
  },
});
