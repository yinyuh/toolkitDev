import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";

const pageSource = fs.readFileSync(new URL("../src/pages/index.astro", import.meta.url), "utf8");
const filterScript = pageSource.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(filterScript);

function createHomepage(category) {
  const query = category ? `?category=${category}` : "";
  const dom = new JSDOM(`
    <div id="filter-container">
      <button class="filter-btn active" data-filter="all" aria-pressed="true">全部</button>
      <button class="filter-btn" data-filter="developer" aria-pressed="false">开发工具</button>
      <button class="filter-btn" data-filter="text" aria-pressed="false">文本工具</button>
    </div>
    <div class="tool-card" data-categoria="developer">JSON</div>
    <div class="tool-card" data-categoria="text">文本对比</div>
  `, { url: `http://localhost/${query}#tools-grid`, runScripts: "outside-only" });

  dom.window.eval(filterScript);
  dom.window.document.dispatchEvent(new dom.window.Event("DOMContentLoaded", { bubbles: true }));
  return dom;
}

test("category deep links select the matching filter and hide unrelated cards", () => {
  const dom = createHomepage("developer");
  const developerButton = dom.window.document.querySelector('[data-filter="developer"]');
  const allButton = dom.window.document.querySelector('[data-filter="all"]');
  const developerCard = dom.window.document.querySelector('[data-categoria="developer"]');
  const textCard = dom.window.document.querySelector('[data-categoria="text"]');

  assert.equal(developerButton.getAttribute("aria-pressed"), "true");
  assert.equal(allButton.getAttribute("aria-pressed"), "false");
  assert.equal(developerCard.classList.contains("hidden"), false);
  assert.equal(textCard.classList.contains("hidden"), true);
  dom.window.close();
});

test("unknown categories keep all tools visible and filter buttons remain usable", () => {
  const dom = createHomepage("unknown");
  const cards = dom.window.document.querySelectorAll(".tool-card");
  cards.forEach((card) => assert.equal(card.classList.contains("hidden"), false));

  const textButton = dom.window.document.querySelector('[data-filter="text"]');
  textButton.click();
  assert.equal(textButton.getAttribute("aria-pressed"), "true");
  assert.equal(dom.window.document.querySelector('[data-categoria="developer"]').classList.contains("hidden"), true);
  assert.equal(dom.window.document.querySelector('[data-categoria="text"]').classList.contains("hidden"), false);
  dom.window.close();
});
