import test from "node:test";
import assert from "node:assert/strict";
import {
  formatJson,
  getJsonErrorLocation,
  minifyJson,
} from "../src/utils/json-format.js";

test("formats and minifies valid JSON with Unicode preserved", () => {
  const input = '{"name":"工具","items":[1,true,null]}';
  assert.equal(formatJson(input, { indent: 2 }), '{\n  "name": "工具",\n  "items": [\n    1,\n    true,\n    null\n  ]\n}');
  assert.equal(formatJson(input, { indent: 4 }).includes('\n    "name"'), true);
  assert.equal(formatJson(input, { indent: "tab" }).includes('\n\t"name"'), true);
  assert.equal(minifyJson(formatJson(input)), input);
});

test("recursively sorts object keys without reordering arrays", () => {
  const input = '{"z":1,"a":{"d":4,"c":3},"list":[{"b":2,"a":1}]}';
  assert.equal(
    minifyJson(input, { sortKeys: true }),
    '{"a":{"c":3,"d":4},"list":[{"a":1,"b":2}],"z":1}',
  );
});

test("supports JSON primitive values", () => {
  assert.equal(formatJson('"hello"'), '"hello"');
  assert.equal(minifyJson(" true "), "true");
  assert.equal(formatJson("null"), "null");
});

test("locates JSON syntax errors by line and column", () => {
  const input = '{\n  "name": "tool",\n  "value":,\n}';
  assert.throws(() => formatJson(input));
  try {
    formatJson(input);
  } catch (error) {
    const location = getJsonErrorLocation(error, input);
    assert.ok(location);
    assert.equal(location.line, 3);
    assert.equal(location.column, 11);
  }
});
