import test from "node:test";
import assert from "node:assert/strict";
import { decodeUrl, encodeUrl } from "../src/utils/url-codec.js";

test("encodes and decodes URL components with UTF-8", () => {
  const input = "中文 emoji 👋 /?=&+%";
  const encoded = encodeUrl(input, "component");
  assert.equal(encoded, encodeURIComponent(input));
  assert.equal(decodeUrl(encoded, "component"), input);
  assert.equal(encoded.includes("%20"), true);
});

test("preserves reserved characters in full URL mode", () => {
  const input = "https://example.com/search?q=中文&lang=zh";
  const encoded = encodeUrl(input, "uri");
  assert.equal(encoded, encodeURI(input));
  assert.equal(decodeUrl(encoded, "uri"), input);
});

test("supports form encoding with plus signs for spaces", () => {
  assert.equal(encodeUrl("hello world+中文", "form"), "hello+world%2B%E4%B8%AD%E6%96%87");
  assert.equal(decodeUrl("hello+world%2B%E4%B8%AD%E6%96%87", "form"), "hello world+中文");
});

test("handles empty input and rejects malformed escapes", () => {
  assert.equal(encodeUrl("", "component"), "");
  assert.equal(decodeUrl("", "component"), "");
  assert.throws(() => decodeUrl("%E0%A4%A", "component"), /URI malformed/);
  assert.throws(() => decodeUrl("abc%", "form"), /URI malformed/);
});
