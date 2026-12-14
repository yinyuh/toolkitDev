const URL_MODES = new Set(["component", "uri", "form"]);

function assertMode(mode) {
  if (!URL_MODES.has(mode)) {
    throw new Error(`Unsupported URL encoding mode: ${mode}`);
  }
}

export function encodeUrl(input, mode = "component") {
  assertMode(mode);
  if (mode === "uri") return encodeURI(input);

  const encoded = encodeURIComponent(input);
  return mode === "form" ? encoded.replace(/%20/g, "+") : encoded;
}

export function decodeUrl(input, mode = "component") {
  assertMode(mode);
  if (mode === "uri") return decodeURI(input);

  const normalized = mode === "form" ? input.replace(/\+/g, " ") : input;
  return decodeURIComponent(normalized);
}
