import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { JSDOM } from "jsdom";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const dom = new JSDOM("<!doctype html><html><body><div id=\"root\"></div></body></html>", {
  url: "http://localhost/tools/xsd-viewer",
});

Object.defineProperty(globalThis, "window", { value: dom.window, configurable: true });
Object.defineProperty(globalThis, "document", { value: dom.window.document, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
Object.defineProperty(globalThis, "DOMParser", { value: dom.window.DOMParser, configurable: true });
Object.defineProperty(globalThis, "FileReader", { value: dom.window.FileReader, configurable: true });
globalThis.requestAnimationFrame = (callback) => setTimeout(callback, 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
dom.window.requestAnimationFrame = globalThis.requestAnimationFrame;
dom.window.cancelAnimationFrame = globalThis.cancelAnimationFrame;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const messagePorts = [];
const trackMessageChannel = (MessageChannel) => class extends MessageChannel {
  constructor() {
    super();
    this.port1.unref?.();
    this.port2.unref?.();
    messagePorts.push(this.port1, this.port2);
  }
};
if (globalThis.MessageChannel) globalThis.MessageChannel = trackMessageChannel(globalThis.MessageChannel);
if (dom.window.MessageChannel) dom.window.MessageChannel = trackMessageChannel(dom.window.MessageChannel);

const bundle = await build({
  stdin: {
    contents: `
      export { default as XsdViewer } from "./src/components/tools/XsdViewer.jsx";
      export { default as React, act } from "react";
      export { createRoot } from "react-dom/client";
    `,
    resolveDir: projectRoot,
  },
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  jsx: "automatic",
  logLevel: "silent",
});
const { XsdViewer, React, act, createRoot } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);
stop();

const buttonByText = (text) => Array.from(document.querySelectorAll("button"))
  .find((button) => button.textContent.trim() === text);

test("loads the sample, supports graph interactions and preserves valid state on errors", async (t) => {
  const container = document.getElementById("root");
  const root = createRoot(container);
  t.after(async () => {
    await act(async () => root.unmount());
    messagePorts.forEach((port) => port.close());
    dom.window.close();
  });

  await act(async () => {
    root.render(React.createElement(XsdViewer));
  });
  assert.ok(buttonByText("加载示例"));

  await act(async () => {
    buttonByText("加载示例").click();
    await new Promise((resolve) => setTimeout(resolve, 70));
  });

  assert.ok(document.querySelector(".xsd-viewport"));
  assert.ok(document.querySelectorAll(".xsd-node").length > 3);
  assert.ok(document.body.textContent.includes("library-sample.xsd"));

  await act(async () => {
    buttonByText("全部折叠").click();
  });
  assert.equal(document.querySelectorAll(".xsd-node").length, 1);

  await act(async () => {
    buttonByText("全部展开").click();
  });
  assert.ok(document.querySelectorAll(".xsd-node").length > 3);

  const rootToggle = document.querySelector(".xsd-node-root [data-node-control]");
  await act(async () => {
    rootToggle.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  });
  assert.equal(document.querySelectorAll(".xsd-node").length, 1);
  await act(async () => {
    document.querySelector(".xsd-node-root [data-node-control]")
      .dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  });
  assert.ok(document.querySelectorAll(".xsd-node").length > 3);

  await act(async () => {
    document.querySelector('button[aria-label="放大"]').click();
  });
  assert.ok(document.body.textContent.includes("120%"));

  const viewport = document.querySelector('[aria-label="XSD 结构树画布"]');
  viewport.getBoundingClientRect = () => ({ width: 800, height: 600, left: 0, top: 0 });
  await act(async () => {
    buttonByText("适应窗口").click();
  });
  const graphTransform = document.querySelector(".xsd-viewport > g").getAttribute("transform");

  viewport.setPointerCapture = () => {};
  viewport.hasPointerCapture = () => true;
  viewport.releasePointerCapture = () => {};
  const pointerDown = new dom.window.MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 100, clientY: 100 });
  const pointerMove = new dom.window.MouseEvent("pointermove", { bubbles: true, clientX: 150, clientY: 135 });
  const pointerUp = new dom.window.MouseEvent("pointerup", { bubbles: true, clientX: 150, clientY: 135 });
  Object.defineProperties(pointerDown, { pointerId: { value: 1 } });
  Object.defineProperties(pointerMove, { pointerId: { value: 1 } });
  Object.defineProperties(pointerUp, { pointerId: { value: 1 } });
  await act(async () => {
    viewport.dispatchEvent(pointerDown);
    viewport.dispatchEvent(pointerMove);
    viewport.dispatchEvent(pointerUp);
  });
  assert.notEqual(document.querySelector(".xsd-viewport > g").getAttribute("transform"), graphTransform);

  await act(async () => {
    buttonByText("源码").click();
  });
  assert.ok(document.querySelector("pre").textContent.includes("<?xml version=\"1.0\" encoding=\"UTF-8\"?>"));
  assert.ok(document.querySelector("pre").textContent.includes("<xs:documentation>图书馆约束示例</xs:documentation>"));

  const input = document.querySelector('input[type="file"]');
  const invalidFile = new dom.window.File(["<root />"], "invalid.xsd", { type: "text/xml" });
  Object.defineProperty(input, "files", { value: [invalidFile], configurable: true });
  const originalConsoleError = console.error;
  console.error = (...args) => {
    if (!String(args[0]).includes("XSD parsing error")) originalConsoleError(...args);
  };
  try {
    await act(async () => {
      input.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 90));
    });
  } finally {
    console.error = originalConsoleError;
  }

  assert.ok(document.body.textContent.includes("文件不是有效的 XSD"));
  assert.ok(document.body.textContent.includes("library-sample.xsd"));
  assert.ok(document.querySelector("pre").textContent.includes("xs:schema"));
});
