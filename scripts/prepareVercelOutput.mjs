#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const src = path.resolve("frontend", "dist");
const dest = path.resolve("dist");

if (!fs.existsSync(path.join(src, "index.html"))) {
  throw new Error(
    `Missing built frontend entrypoint at ${path.join(src, "index.html")}. Run frontend build first.`
  );
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });

if (!fs.existsSync(path.join(dest, "index.html"))) {
  throw new Error(
    `Failed to copy frontend build output to ${path.join(dest, "index.html")}.`
  );
}

console.log("Prepared root dist/ from frontend/dist");
