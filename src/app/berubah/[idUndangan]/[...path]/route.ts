import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { env } from "@/env";
import { assetContentType } from "@/lib/asset-path";
import { MUSIC_FILE } from "@/lib/music-upload";
import { assetFile } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ idUndangan: string; path: string[] }> };

// Serves invitation photos/music from local disk (data/assets), with Range support for audio seeking.
async function serve(request: Request, { params }: Context) {
  const { idUndangan, path } = await params;
  const contentType = assetContentType(idUndangan, path);
  const file = contentType && assetFile(env.ASSETS_DIR, idUndangan, path);
  if (!file) return new Response(null, { status: 404 });
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return new Response(null, { status: 404 });

  const headers = new Headers({
    "Content-Type": contentType,
    // Music is overwritten in place, so it is revalidated; photos get new names on upload.
    "Cache-Control": path.join("/") === MUSIC_FILE ? "no-cache" : "public, max-age=3600",
    "Accept-Ranges": "bytes",
    "Last-Modified": info.mtime.toUTCString(),
    "X-Content-Type-Options": "nosniff",
  });
  let start = 0, end = info.size - 1, status = 200;
  const range = request.headers.get("range");
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match && (match[1] || match[2])) {
      start = match[1] ? Number(match[1]) : Math.max(0, info.size - Number(match[2]));
      end = match[1] && match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
    }
    if (!match || start > end || start >= info.size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    }
    status = 206;
    headers.set("Content-Range", `bytes ${start}-${end}/${info.size}`);
  }
  headers.set("Content-Length", String(end - start + 1));
  if (request.method === "HEAD" || info.size === 0) return new Response(null, { status, headers });
  return new Response(Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream, { status, headers });
}

export const GET = serve;
export const HEAD = serve;
