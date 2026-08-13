import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the current VJ portfolio", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /VJ 小志/);
  assert.match(html, /徐志杰/);
  assert.match(html, /LIVE VISUAL ARTIST/);
  assert.match(html, /艺名：VJ 小志/);
  assert.match(html, /<dt>年龄<\/dt><dd>21<\/dd>/);
  assert.match(html, /<dt>工作经验<\/dt><dd>3 年<\/dd>/);
  assert.match(html, /profile\/profile-01\.jpg/);
  assert.match(html, /azzz4333/);
  assert.match(html, /tel:19230567541/);
  assert.match(html, /live-01-web\.mp4/);
  assert.match(html, /live-02-web\.mp4/);
  assert.doesNotMatch(html, /页面视觉控制|切换为 cyan|ENERGY MAX/);
  assert.doesNotMatch(
    html,
    /一段短 Demo|我的工作不是简单地播放素材|用节奏、光影与画面|REAL-TIME ENERGY|THEY SHOULD|向下探索/,
  );
  assert.doesNotMatch(html, /Your site is taking shape|Building your site/);
});

test("keeps the GitHub Pages export isolated from the Sites fallback", async () => {
  const [
    layout,
    page,
    nextConfig,
    githubTsconfig,
    packageJson,
    githubBuild,
    worker,
    mediaCleanup,
    cname,
    noJekyll,
  ] =
    await Promise.all([
      readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
      readFile(new URL("../next.config.ts", import.meta.url), "utf8"),
      readFile(new URL("../tsconfig.github.json", import.meta.url), "utf8"),
      readFile(new URL("../package.json", import.meta.url), "utf8"),
      readFile(new URL("../scripts/build-github.mjs", import.meta.url), "utf8"),
      readFile(new URL("../worker/index.ts", import.meta.url), "utf8"),
      readFile(
        new URL("../scripts/remove-external-media.mjs", import.meta.url),
        "utf8",
      ),
      readFile(new URL("../public/CNAME", import.meta.url), "utf8"),
      readFile(new URL("../public/.nojekyll", import.meta.url), "utf8"),
    ]);

  assert.match(
    layout,
    /metadataBase:\s*new URL\(siteUrl\)/,
  );
  assert.match(layout, /https:\/\/azzz4333\.top\/visual\//);
  assert.doesNotMatch(layout, /next\/headers|generateMetadata/);
  assert.match(page, /\/media\/live-01-web\.mp4/);
  assert.match(page, /\/media\/live-02-web\.mp4/);
  assert.doesNotMatch(page, /\/media\/live-0[12]-full\.mp4/);
  assert.match(nextConfig, /npm_lifecycle_event === "build:github"/);
  assert.match(nextConfig, /output:\s*isGitHubPagesBuild \? "export"/);
  assert.match(nextConfig, /basePath:\s*isGitHubPagesBuild \? "\/visual"/);
  assert.match(nextConfig, /tsconfig\.github\.json/);
  assert.match(githubTsconfig, /"worker"/);
  assert.match(githubTsconfig, /"db"/);
  assert.match(packageJson, /"build": "vinext build/);
  assert.match(
    packageJson,
    /"build:github": "node scripts\/build-github\.mjs"/,
  );
  assert.match(githubBuild, /NEXT_PUBLIC_BASE_PATH:\s*"\/visual"/);
  assert.match(
    worker,
    /\["\/media\/live-01-web\.mp4", "live-01-full\.mp4"\]/,
  );
  assert.match(
    worker,
    /\["\/media\/live-02-web\.mp4", "live-02-full\.mp4"\]/,
  );
  assert.match(mediaCleanup, /dist\/client\/media\/live-01-web\.mp4/);
  assert.match(mediaCleanup, /dist\/client\/media\/live-02-web\.mp4/);
  assert.equal(cname.trim(), "visual.azzz4333.top");
  assert.equal(noJekyll.trim(), "");
});
