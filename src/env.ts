import { z } from "zod";

// Self-hosted on the RibuRupa laptop server (VPS = read-only fallback). No Supabase/Vercel.
export const env = z
  .object({
    SQLITE_PATH: z.string().min(1).default("./data/wedding.sqlite"),
    /** Uploaded photos and music, served from /berubah/<slug>/... */
    ASSETS_DIR: z.string().min(1).default("./data/assets"),
    SITE_URL: z.url({ protocol: /^https?$/ }).transform((value, context) => {
      const url = new URL(value);
      if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
        context.addIssue({ code: "custom", message: "SITE_URL harus berupa origin tanpa kredensial, path, query, atau fragment." });
        return z.NEVER;
      }
      return url.origin;
    }),
    /** Remote Turso source; only used by scripts/import-hosted.ts during migration. */
    TURSO_DATABASE_URL: z.url().optional(),
    TURSO_AUTH_TOKEN: z.string().min(1).optional(),
  })
  .parse(process.env);
