/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  MEDIA: R2Bucket;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface R2Range {
  offset: number;
  length: number;
}

interface R2ObjectBody {
  body: ReadableStream;
  size: number;
  range?: R2Range;
  writeHttpMetadata(headers: Headers): void;
}

interface R2Object {
  size: number;
  writeHttpMetadata(headers: Headers): void;
}

interface R2Bucket {
  get(
    key: string,
    options?: { range?: R2Range },
  ): Promise<R2ObjectBody | null>;
  head(key: string): Promise<R2Object | null>;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const mediaKeys = new Map([
  ["/media/showreel.mp4", "showreel.mp4"],
  ["/media/live-01-full.mp4", "live-01-full.mp4"],
  ["/media/live-02-full.mp4", "live-02-full.mp4"],
  ["/media/live-01-web.mp4", "live-01-full.mp4"],
  ["/media/live-02-web.mp4", "live-02-full.mp4"],
]);

const mediaFallbackUrls = new Map([
  [
    "/media/showreel.mp4",
    "https://raw.githubusercontent.com/Azzz-2/vj-xiaozhi-portfolio/main/public/media/showreel.mp4",
  ],
  [
    "/media/live-01-web.mp4",
    "https://raw.githubusercontent.com/Azzz-2/vj-xiaozhi-portfolio/main/public/media/live-01-web.mp4",
  ],
  [
    "/media/live-02-web.mp4",
    "https://raw.githubusercontent.com/Azzz-2/vj-xiaozhi-portfolio/main/public/media/live-02-web.mp4",
  ],
]);

function parseRange(value: string | null, size: number): R2Range | null {
  if (!value) return null;

  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim());
  if (!match) return null;

  const [, startValue, endValue] = match;
  if (!startValue && !endValue) return null;

  if (!startValue) {
    const suffixLength = Math.min(Number(endValue), size);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
    return { offset: size - suffixLength, length: suffixLength };
  }

  const offset = Number(startValue);
  const requestedEnd = endValue ? Number(endValue) : size - 1;
  if (
    !Number.isFinite(offset) ||
    !Number.isFinite(requestedEnd) ||
    offset < 0 ||
    offset >= size ||
    requestedEnd < offset
  ) {
    return null;
  }

  const end = Math.min(requestedEnd, size - 1);
  return { offset, length: end - offset + 1 };
}

async function serveMedia(
  request: Request,
  env: Env,
  key: string,
  fallbackUrl?: string,
): Promise<Response> {
  const metadata = await env.MEDIA.head(key);
  if (!metadata) {
    if (!fallbackUrl) return new Response("Not found", { status: 404 });

    const upstreamHeaders = new Headers();
    const range = request.headers.get("range");
    if (range) upstreamHeaders.set("Range", range);

    const upstream = await fetch(fallbackUrl, {
      headers: upstreamHeaders,
      method: request.method,
      redirect: "follow",
    });
    const headers = new Headers(upstream.headers);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "public, max-age=86400");
    headers.set("Content-Type", "video/mp4");
    headers.delete("Content-Disposition");

    return new Response(request.method === "HEAD" ? null : upstream.body, {
      headers,
      status: upstream.status,
    });
  }

  const requestedRange = parseRange(
    request.headers.get("range"),
    metadata.size,
  );
  if (request.headers.has("range") && !requestedRange) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${metadata.size}` },
    });
  }

  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Content-Type": "video/mp4",
  });
  metadata.writeHttpMetadata(headers);
  headers.set("Content-Type", "video/mp4");

  if (request.method === "HEAD") {
    headers.set("Content-Length", String(metadata.size));
    return new Response(null, { headers });
  }

  const object = await env.MEDIA.get(
    key,
    requestedRange ? { range: requestedRange } : undefined,
  );
  if (!object) return new Response("Not found", { status: 404 });

  if (requestedRange) {
    const end = requestedRange.offset + requestedRange.length - 1;
    headers.set(
      "Content-Range",
      `bytes ${requestedRange.offset}-${end}/${metadata.size}`,
    );
    headers.set("Content-Length", String(requestedRange.length));
    return new Response(object.body, { status: 206, headers });
  }

  headers.set("Content-Length", String(metadata.size));
  return new Response(object.body, { headers });
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    const mediaKey = mediaKeys.get(url.pathname);
    if (mediaKey && (request.method === "GET" || request.method === "HEAD")) {
      return serveMedia(
        request,
        env,
        mediaKey,
        mediaFallbackUrls.get(url.pathname),
      );
    }

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    return handler.fetch(request, env, ctx);
  },
};

export default worker;
