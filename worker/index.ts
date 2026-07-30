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

const mediaAdminHtml = String.raw`<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>VJ 小志媒体上传</title>
    <style>
      :root { color-scheme: dark; font-family: system-ui, sans-serif; }
      body { background: #07070a; color: #f4f4ef; margin: 0; padding: 32px; }
      main { margin: 0 auto; max-width: 760px; }
      h1 { font-size: clamp(28px, 6vw, 56px); margin: 0 0 12px; }
      p { color: #aaaab4; line-height: 1.7; }
      label { display: grid; gap: 8px; margin: 18px 0; }
      input, button { border: 1px solid #3b3b45; border-radius: 8px; padding: 12px; }
      input { background: #111118; color: inherit; }
      button { background: #7df9ff; color: #07070a; cursor: pointer; font-weight: 800; }
      button:disabled { cursor: wait; opacity: .5; }
      pre { background: #111118; border-radius: 8px; min-height: 120px; padding: 16px; white-space: pre-wrap; }
    </style>
  </head>
  <body>
    <main>
      <h1>媒体上传</h1>
      <p>仅用于本次部署。选择对应文件后开始上传，页面会自动分段传输并保留原始时长与声音。</p>
      <label>上传密钥<input id="token" type="password" autocomplete="off"></label>
      <label>Demo · showreel.mp4<input data-key="showreel.mp4" type="file" accept="video/mp4"></label>
      <label>现场 01 · live-01-full.mp4<input data-key="live-01-full.mp4" type="file" accept="video/mp4"></label>
      <label>现场 02 · live-02-full.mp4<input data-key="live-02-full.mp4" type="file" accept="video/mp4"></label>
      <button id="upload" type="button">开始上传</button>
      <pre id="log">等待选择文件</pre>
    </main>
    <script>
      const chunkSize = 32 * 1024 * 1024;
      const button = document.querySelector("#upload");
      const log = document.querySelector("#log");
      const tokenInput = document.querySelector("#token");

      function write(message) {
        log.textContent += "\n" + message;
        log.scrollTop = log.scrollHeight;
      }

      async function requestJson(url, options) {
        const response = await fetch(url, {
          ...options,
          headers: {
            authorization: "Bearer " + tokenInput.value,
            ...(options.headers || {}),
          },
        });
        const text = await response.text();
        if (!response.ok) throw new Error(response.status + ": " + text);
        return text ? JSON.parse(text) : {};
      }

      async function uploadFile(input) {
        const file = input.files[0];
        if (!file) return;
        const key = input.dataset.key;
        const create = await requestJson(
          "/_media-upload?action=create&key=" + encodeURIComponent(key),
          { method: "POST" },
        );
        const parts = [];
        let offset = 0;
        let partNumber = 1;

        while (offset < file.size) {
          const chunk = file.slice(offset, offset + chunkSize);
          const query = new URLSearchParams({
            action: "part",
            key,
            uploadId: create.uploadId,
            partNumber: String(partNumber),
          });
          const part = await requestJson("/_media-upload?" + query, {
            method: "PUT",
            body: chunk,
            headers: { "content-type": "application/octet-stream" },
          });
          parts.push(part);
          offset += chunk.size;
          write(key + " · " + Math.round(offset / file.size * 100) + "%");
          partNumber += 1;
        }

        const completeQuery = new URLSearchParams({
          action: "complete",
          key,
          uploadId: create.uploadId,
        });
        await requestJson("/_media-upload?" + completeQuery, {
          method: "POST",
          body: JSON.stringify({ parts }),
          headers: { "content-type": "application/json" },
        });
        write(key + " · 完成");
      }

      button.addEventListener("click", async () => {
        button.disabled = true;
        log.textContent = "开始上传";
        try {
          const inputs = document.querySelectorAll('input[type="file"]');
          for (const input of inputs) await uploadFile(input);
          write("全部完成");
        } catch (error) {
          write("上传失败：" + error.message);
        } finally {
          button.disabled = false;
        }
      });
    </script>
  </body>
</html>`;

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

    if (url.pathname === "/_media-admin" && request.method === "GET") {
      return new Response(mediaAdminHtml, {
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "text/html; charset=utf-8",
          "X-Robots-Tag": "noindex, nofollow",
        },
      });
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
