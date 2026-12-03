import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("the project exposes a production start command", async () => {
  const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(packageJson.scripts.start, "node server/index.js");
  assert.equal(packageJson.scripts.build, "vite build");
});

test("the container uses the active Node.js LTS line", async () => {
  const dockerfile = await readFile(new URL("../Dockerfile", import.meta.url), "utf8");
  assert.match(dockerfile, /node:26-alpine/);
});

test("the server binds to Render's public interface and provides a health route", async () => {
  const server = await readFile(new URL("../server/index.js", import.meta.url), "utf8");
  assert.match(server, /"0\.0\.0\.0"/);
  assert.match(server, /"\/health"/);
});
