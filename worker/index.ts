/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  MEDIA: R2Bucket;
  MEDIA_UPLOAD_TOKEN?: string;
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

interface R2UploadedPart {
  partNumber: number;
  etag: string;
}

interface R2MultipartUpload {
  uploadId: string;
  uploadPart(
    partNumber: number,
    value: ReadableStream | ArrayBuffer,
  ): Promise<R2UploadedPart>;
  complete(parts: R2UploadedPart[]): Promise<void>;
}

interface R2Bucket {
  get(
    key: string,
    options?: { range?: R2Range },
  ): Promise<R2ObjectBody | null>;
  head(key: string): Promise<R2Object | null>;
  createMultipartUpload(
    key: string,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<R2MultipartUpload>;
  resumeMultipartUpload(key: string, uploadId: string): R2MultipartUpload;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const mediaKeys = new Map([
  ["/media/showreel.mp4", "showreel.mp4"],
  ["/media/live-01-full.mp4", "live-01-full.mp4"],
  ["/media/live-02-full.mp4", "live-02-full.mp4"],
]);

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function isAuthorized(request: Request, env: Env): boolean {
  const token = env.MEDIA_UPLOAD_TOKEN;
  return Boolean(
    token && request.headers.get("authorization") === `Bearer ${token}`,
  );
}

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
): Promise<Response> {
  const metadata = await env.MEDIA.head(key);
  if (!metadata) return new Response("Not found", { status: 404 });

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

async function handleMediaUpload(
  request: Request,
  env: Env,
): Promise<Response> {
  if (!isAuthorized(request, env)) {
    return json({ error: "Unauthorized" }, 401);
  }

  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  const key = url.searchParams.get("key");
  if (!key || !mediaKeys.has(`/media/${key}`)) {
    return json({ error: "Invalid media key" }, 400);
  }

  if (request.method === "POST" && action === "create") {
    const upload = await env.MEDIA.createMultipartUpload(key, {
      httpMetadata: { contentType: "video/mp4" },
    });
    return json({ uploadId: upload.uploadId });
  }

  const uploadId = url.searchParams.get("uploadId");
  if (!uploadId) return json({ error: "Missing uploadId" }, 400);

  const upload = env.MEDIA.resumeMultipartUpload(key, uploadId);

  if (request.method === "PUT" && action === "part") {
    const partNumber = Number(url.searchParams.get("partNumber"));
    if (
      !Number.isInteger(partNumber) ||
      partNumber < 1 ||
      partNumber > 10000 ||
      !request.body
    ) {
      return json({ error: "Invalid upload part" }, 400);
    }

    const part = await upload.uploadPart(partNumber, request.body);
    return json(part);
  }

  if (request.method === "POST" && action === "complete") {
    const body = (await request.json()) as { parts?: R2UploadedPart[] };
    if (!Array.isArray(body.parts) || body.parts.length === 0) {
      return json({ error: "Missing upload parts" }, 400);
    }
    await upload.complete(body.parts);
    return json({ ok: true, key });
  }

  return json({ error: "Unsupported upload action" }, 400);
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
      return serveMedia(request, env, mediaKey);
    }

    if (url.pathname === "/_media-upload") {
      return handleMediaUpload(request, env);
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
