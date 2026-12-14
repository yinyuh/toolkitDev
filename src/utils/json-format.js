function sortValueKeys(value) {
  if (Array.isArray(value)) {
    return value.map(sortValueKeys);
  }

  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortValueKeys(value[key])]),
    );
  }

  return value;
}

function parseJson(input, sortKeys) {
  if (typeof input !== "string" || !input.trim()) {
    throw new Error("JSON input cannot be empty");
  }

  const value = JSON.parse(input);
  return sortKeys ? sortValueKeys(value) : value;
}

export function formatJson(input, { indent = 2, sortKeys = false } = {}) {
  const value = parseJson(input, sortKeys);
  const indentation = indent === "tab" ? "\t" : Number(indent);
  return JSON.stringify(value, null, indentation);
}

export function minifyJson(input, { sortKeys = false } = {}) {
  return JSON.stringify(parseJson(input, sortKeys));
}

function createLocation(input, position) {
  const beforeError = input.slice(0, position);
  const line = beforeError.split("\n").length;
  const lastLineBreak = beforeError.lastIndexOf("\n");

  return {
    line,
    column: position - lastLineBreak,
    position,
  };
}

export function getJsonErrorLocation(error, input) {
  const message = error instanceof Error ? error.message : String(error);
  const lineColumnMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);

  if (lineColumnMatch) {
    return {
      line: Number(lineColumnMatch[1]),
      column: Number(lineColumnMatch[2]),
      position: null,
    };
  }

  const positionMatch = message.match(/position\s+(\d+)/i);
  if (positionMatch) {
    return createLocation(input, Number(positionMatch[1]));
  }

  // 新版 V8 有时只返回错误片段，例如：Unexpected token ',', ..."..." is not valid JSON。
  const tokenMatch = message.match(/^Unexpected token '(.*?)',/);
  const snippetMatch = message.match(/\.\.\.("[\s\S]*") is not valid JSON$/);
  if (tokenMatch && snippetMatch) {
    const snippet = snippetMatch[1].slice(1, -1);
    const snippetStart = input.indexOf(snippet);
    const tokenOffset = snippet.indexOf(tokenMatch[1]);
    if (snippetStart >= 0 && tokenOffset >= 0) {
      return createLocation(input, snippetStart + tokenOffset);
    }
  }

  if (/Unexpected end of JSON input/.test(message)) {
    return createLocation(input, input.length);
  }

  return null;
}
