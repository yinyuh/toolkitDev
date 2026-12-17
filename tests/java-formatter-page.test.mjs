import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { JSDOM } from "jsdom";

const pageDirectory = fileURLToPath(new URL("../src/pages/tools/", import.meta.url));
const pageSource = fs.readFileSync(new URL("../src/pages/tools/text-formatter.astro", import.meta.url), "utf8");
const pageScript = pageSource.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(pageScript);

const bundle = await build({
  stdin: {
    contents: pageScript,
    resolveDir: pageDirectory,
  },
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  logLevel: "silent",
});
stop();

const html = fs.readFileSync(new URL("../dist/tools/text-formatter/index.html", import.meta.url), "utf8");
const dom = new JSDOM(html, {
  url: "http://localhost/tools/text-formatter",
  runScripts: "outside-only",
});
dom.window.eval(bundle.outputFiles[0].text);
dom.window.document.dispatchEvent(new dom.window.Event("DOMContentLoaded", { bubbles: true }));

const document = dom.window.document;
const input = document.getElementById("textInput");
const output = document.getElementById("textOutput");
const formatSelect = document.getElementById("formatSelect");

const source = `public class Hello {
  public static void main(String[] args) {
    String message = "Hello";
    int value = 1;
    value = value + ++value;
  }
}`;

test("Java selection, compression and formatting work through existing page controls", async (t) => {
  t.after(() => dom.window.close());
  formatSelect.value = "java";
  formatSelect.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  assert.equal(document.getElementById("javaConfig").classList.contains("hidden"), false);

  input.value = source;
  document.getElementById("compressBtn").click();
  assert.equal(
    output.textContent,
    'public class Hello{public static void main(String[] args){String message="Hello";int value=1;value=value+ ++value;}}',
  );

  document.getElementById("formatBtn").click();
  assert.ok(output.textContent.includes("public class Hello {"));
  assert.ok(output.textContent.includes('    public static void main(String[] args) {'));
  assert.ok(output.textContent.includes('        String message = "Hello";'));
  assert.ok(output.textContent.includes("        value = value + ++value;"));

  formatSelect.value = "auto";
  input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 600));
  assert.equal(formatSelect.value, "java");

  document.getElementById("validateBtn").click();
  assert.ok(input.classList.contains("border-green-500"));
});
