import test from "node:test";
import assert from "node:assert/strict";
import {
  categoryNameMap,
  toolCategories,
  toolPages,
  toolTitleMap,
} from "../src/data/toolData.js";

test("tool navigation metadata is complete and unique", () => {
  assert.ok(toolPages.length >= 40);
  const slugs = toolPages.map((tool) => tool.slug);
  assert.equal(new Set(slugs).size, slugs.length);

  for (const tool of toolPages) {
    assert.ok(tool.title, `${tool.slug} missing title`);
    assert.ok(tool.shortTitle, `${tool.slug} missing short title`);
    assert.ok(tool.description, `${tool.slug} missing description`);
    assert.equal(tool.url, `/tools/${tool.slug}`);
    assert.ok(categoryNameMap[tool.category], `${tool.slug} has an unmapped category`);
    assert.ok(tool.icon, `${tool.slug} missing icon`);
    assert.equal(tool.isToolPage, true);
  }
});

test("new and existing tools use the same Chinese labels everywhere", () => {
  assert.equal(toolTitleMap["xsd-viewer"], "XSD 结构查看");
  assert.equal(toolTitleMap["json-formatter"], "JSON 格式化校验");
  assert.equal(toolTitleMap["url-encoder-decoder"], "URL 编解码");
  assert.equal(toolTitleMap["base85-encoder-decoder"], "Base85 编解码");
  assert.equal(toolTitleMap["base64-encoder-decoder"], "Base64 编解码");
});

test("category navigation only exposes categories with matching label data", () => {
  assert.ok(toolCategories.includes("developer"));
  for (const category of toolCategories) {
    assert.ok(categoryNameMap[category]);
    assert.ok(toolPages.some((tool) => tool.category === category));
  }
});
