import { rm } from "node:fs/promises";
import { resolve } from "node:path";

const buildCopies = [
  resolve("dist/client/media/showreel.mp4"),
  resolve("dist/client/media/live-01.mp4"),
  resolve("dist/client/media/live-02.mp4"),
  resolve("dist/client/media/live-01-full.mp4"),
  resolve("dist/client/media/live-02-full.mp4"),
  resolve("dist/client/media/live-01-web.mp4"),
  resolve("dist/client/media/live-02-web.mp4"),
];

await Promise.all(
  buildCopies.map((file) => rm(file, { force: true })),
);
