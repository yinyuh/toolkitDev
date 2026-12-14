import test from "node:test";
import assert from "node:assert/strict";
import {
  decodeAscii85,
  decodeAscii85Text,
  encodeAscii85,
  encodeAscii85Text,
} from "../src/utils/ascii85.js";

const bytes = (text) => new TextEncoder().encode(text);

test("encodes standard Ascii85 vectors", () => {
  const vectors = [
    ["", ""],
    ["Man ", "9jqo^"],
    ["hello world", "BOu!rD]j7BEbo7"],
  ];

  for (const [plain, encoded] of vectors) {
    assert.equal(encodeAscii85(bytes(plain)), encoded);
    assert.deepEqual(decodeAscii85(encoded), bytes(plain));
  }
});

test("handles partial groups and zero compression like Adobe Ascii85", () => {
  assert.equal(encodeAscii85(Uint8Array.of(0)), "!!");
  assert.equal(encodeAscii85(Uint8Array.of(0, 0)), "!!!");
  assert.equal(encodeAscii85(Uint8Array.of(0, 0, 0)), "!!!!");
  assert.equal(encodeAscii85(Uint8Array.of(0, 0, 0, 0)), "z");
  assert.equal(encodeAscii85(Uint8Array.of(0, 0, 0, 0, 0)), "z!!");
  assert.equal(
    encodeAscii85(Uint8Array.of(0, 0, 0, 0), { compressZero: false }),
    "!!!!!",
  );
  assert.deepEqual(decodeAscii85("z!!"), Uint8Array.of(0, 0, 0, 0, 0));
});

test("accepts the maximum uint32 group", () => {
  const maximum = Uint8Array.of(255, 255, 255, 255);
  assert.equal(encodeAscii85(maximum), "s8W-!");
  assert.deepEqual(decodeAscii85("s8W-!"), maximum);
});

test("supports optional Adobe delimiters and ASCII whitespace", () => {
  assert.equal(encodeAscii85Text("Man ", { wrap: true }), "<~9jqo^~>");
  assert.equal(encodeAscii85Text("", { wrap: true }), "<~~>");
  assert.equal(decodeAscii85Text("  <~\n9jqo^\t~>  "), "Man ");
  assert.equal(decodeAscii85Text("<~~>"), "");
});

test("round-trips UTF-8 text and arbitrary binary data", () => {
  const text = "你好，Base85 👋\nsecond line";
  assert.equal(decodeAscii85Text(encodeAscii85Text(text)), text);

  const allBytes = Uint8Array.from({ length: 256 }, (_, index) => index);
  assert.deepEqual(decodeAscii85(encodeAscii85(allBytes)), allBytes);
});

test("rejects malformed Ascii85 input", () => {
  const invalidInputs = [
    "!",
    "!z!!!",
    "!!!!!z!",
    "uuuuu",
    "9jqo^~",
    "<~9jqo^",
    "9jqo^~>",
    "<~9jqo^~> trailing",
  ];

  for (const input of invalidInputs) {
    assert.throws(() => decodeAscii85(input), input);
  }
});

test("rejects decoded bytes that are not valid UTF-8 text", () => {
  assert.equal(decodeAscii85("rr")[0], 255);
  assert.throws(() => decodeAscii85Text("rr"), /UTF-8/);
});
