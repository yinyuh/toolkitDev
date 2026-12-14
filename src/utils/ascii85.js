const ASCII85_BASE = 85;
const ASCII85_OFFSET = 33;
const UINT32_MAX = 0xffffffff;

/**
 * 将一个四字节分组编码为 Ascii85，尾部不足四字节时按规范补零并截断输出。
 */
function encodeGroup(bytes, offset, length) {
  let value = 0;
  for (let index = 0; index < 4; index += 1) {
    value = value * 256 + (index < length ? bytes[offset + index] : 0);
  }

  const encoded = new Array(5);
  for (let index = 4; index >= 0; index -= 1) {
    encoded[index] = String.fromCharCode((value % ASCII85_BASE) + ASCII85_OFFSET);
    value = Math.floor(value / ASCII85_BASE);
  }

  return encoded.join("").slice(0, length === 4 ? 5 : length + 1);
}

/**
 * 将五个 Ascii85 字符解码为四字节，并拒绝超过 uint32 范围的非法分组。
 */
function decodeGroup(digits) {
  let value = 0;
  for (const digit of digits) {
    value = value * ASCII85_BASE + digit;
  }

  if (value > UINT32_MAX) {
    throw new Error("Ascii85 group exceeds the 32-bit range");
  }

  return [
    Math.floor(value / 0x1000000) & 0xff,
    Math.floor(value / 0x10000) & 0xff,
    Math.floor(value / 0x100) & 0xff,
    value & 0xff,
  ];
}

/**
 * 使用 Adobe Ascii85 编码字节数组。
 * compressZero 控制是否用 z 表示完整的四个零字节，wrap 控制 <~ ~> 包裹符。
 */
export function encodeAscii85(bytes, { wrap = false, compressZero = true } = {}) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError("Ascii85 input must be a Uint8Array");
  }

  const output = [];
  for (let offset = 0; offset < bytes.length; offset += 4) {
    const length = Math.min(4, bytes.length - offset);
    const isFullZeroGroup =
      length === 4 &&
      bytes[offset] === 0 &&
      bytes[offset + 1] === 0 &&
      bytes[offset + 2] === 0 &&
      bytes[offset + 3] === 0;

    if (compressZero && isFullZeroGroup) {
      output.push("z");
    } else {
      output.push(encodeGroup(bytes, offset, length));
    }
  }

  const result = output.join("");
  return wrap ? `<~${result}~>` : result;
}

/**
 * 解码 Adobe Ascii85，允许 ASCII 空白和可选的 <~ ~> 包裹符。
 */
export function decodeAscii85(encoded) {
  if (typeof encoded !== "string") {
    throw new TypeError("Ascii85 input must be a string");
  }

  let input = encoded.trim();
  const hasOpeningDelimiter = input.startsWith("<~");
  const hasClosingDelimiter = input.endsWith("~>");

  if (hasOpeningDelimiter || hasClosingDelimiter) {
    if (!hasOpeningDelimiter || !hasClosingDelimiter) {
      throw new Error("Ascii85 Adobe delimiters are incomplete");
    }
    input = input.slice(2, -2);
  }

  input = input.replace(/[\t\n\v\f\r ]/g, "");

  const output = [];
  let group = [];

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    const code = input.charCodeAt(index);

    if (character === "z") {
      if (group.length !== 0) {
        throw new Error("Ascii85 zero compression is only valid between groups");
      }
      output.push(0, 0, 0, 0);
      continue;
    }

    if (code < ASCII85_OFFSET || code > ASCII85_OFFSET + ASCII85_BASE - 1) {
      throw new Error(`Invalid Ascii85 character at position ${index}: ${character}`);
    }

    group.push(code - ASCII85_OFFSET);
    if (group.length === 5) {
      output.push(...decodeGroup(group));
      group = [];
    }
  }

  if (group.length === 1) {
    throw new Error("Ascii85 final group cannot contain only one character");
  }

  if (group.length > 1) {
    const finalLength = group.length;
    while (group.length < 5) {
      group.push(ASCII85_BASE - 1);
    }
    output.push(...decodeGroup(group).slice(0, finalLength - 1));
  }

  return Uint8Array.from(output);
}

export function encodeAscii85Text(text, options) {
  return encodeAscii85(new TextEncoder().encode(text), options);
}

export function decodeAscii85Text(encoded) {
  const bytes = decodeAscii85(encoded);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Decoded Ascii85 bytes are not valid UTF-8 text");
  }
}
