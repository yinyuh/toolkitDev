const MULTI_CHARACTER_OPERATORS = [
  ">>>=", "<<=", ">>=", ">>>", "...", "->", "::", "++", "--", "==", "!=",
  ">=", "<=", "&&", "||", "+=", "-=", "*=", "/=", "&=", "|=", "^=", "%=",
  "<<", ">>",
];
const SINGLE_CHARACTER_OPERATORS = new Set([
  "=", ">", "<", "!", "~", "?", ":", "+", "-", "*", "/", "&", "|", "^", "%", "@",
]);
const OPERATORS = [...MULTI_CHARACTER_OPERATORS].sort((a, b) => b.length - a.length);
const WORD_TYPES = new Set(["word", "number", "string", "char", "textBlock"]);
const CONTROL_PARENTHESES_KEYWORDS = new Set(["if", "for", "while", "switch", "catch", "synchronized"]);

function getLocation(source, index) {
  const before = source.slice(0, index);
  const line = before.split("\n").length;
  const lastBreak = before.lastIndexOf("\n");
  return { line, column: index - lastBreak };
}

function createLexicalError(source, index, message) {
  const location = getLocation(source, index);
  return new Error(`${message}（第 ${location.line} 行，第 ${location.column} 列）`);
}

function isIdentifierStart(character) {
  return /[A-Za-z_$]/.test(character) || character.charCodeAt(0) >= 0x80;
}

function isIdentifierPart(character) {
  return /[A-Za-z0-9_$]/.test(character) || character.charCodeAt(0) >= 0x80;
}

function readQuoted(source, start, quote) {
  let index = start + 1;
  while (index < source.length) {
    const character = source[index];
    if (character === "\\") {
      index += 2;
      continue;
    }
    if (character === quote) return index + 1;
    if (character === "\n" || character === "\r") {
      throw createLexicalError(source, start, quote === '"' ? "Java 字符串未闭合" : "Java 字符字面量未闭合");
    }
    index += 1;
  }
  throw createLexicalError(source, start, quote === '"' ? "Java 字符串未闭合" : "Java 字符字面量未闭合");
}

function readTextBlock(source, start) {
  let index = start + 3;
  while (index < source.length) {
    if (source[index] === "\\") {
      index += 2;
      continue;
    }
    if (source.startsWith('"""', index)) return index + 3;
    index += 1;
  }
  throw createLexicalError(source, start, "Java 文本块未闭合");
}

export function tokenizeJava(source) {
  if (typeof source !== "string") {
    throw new TypeError("Java 输入必须是字符串");
  }

  const tokens = [];
  let index = 0;
  let separated = false;

  while (index < source.length) {
    const start = index;
    const character = source[index];

    if (/\s/.test(character)) {
      index += 1;
      while (index < source.length && /\s/.test(source[index])) index += 1;
      tokens.push({ type: "space", value: source.slice(start, index), start, end: index });
      separated = true;
      continue;
    }

    if (source.startsWith("//", index)) {
      index += 2;
      while (index < source.length && source[index] !== "\n" && source[index] !== "\r") index += 1;
      tokens.push({ type: "lineComment", value: source.slice(start, index), start, end: index, separated });
      separated = true;
      continue;
    }

    if (source.startsWith("/*", index)) {
      const closing = source.indexOf("*/", index + 2);
      if (closing < 0) throw createLexicalError(source, start, "Java 块注释未闭合");
      index = closing + 2;
      tokens.push({ type: "blockComment", value: source.slice(start, index), start, end: index, separated });
      separated = true;
      continue;
    }

    if (source.startsWith('"""', index)) {
      index = readTextBlock(source, index);
      tokens.push({ type: "textBlock", value: source.slice(start, index), start, end: index, separated });
      separated = false;
      continue;
    }

    if (character === '"' || character === "'") {
      index = readQuoted(source, index, character);
      tokens.push({ type: character === '"' ? "string" : "char", value: source.slice(start, index), start, end: index, separated });
      separated = false;
      continue;
    }

    if (isIdentifierStart(character)) {
      index += 1;
      while (index < source.length && isIdentifierPart(source[index])) index += 1;
      tokens.push({ type: "word", value: source.slice(start, index), start, end: index, separated });
      separated = false;
      continue;
    }

    if (/\d/.test(character)) {
      index += 1;
      while (index < source.length && /[A-Za-z0-9_.]/.test(source[index])) index += 1;
      tokens.push({ type: "number", value: source.slice(start, index), start, end: index, separated });
      separated = false;
      continue;
    }

    const operator = OPERATORS.find((candidate) => source.startsWith(candidate, index));
    if (operator) {
      index += operator.length;
      tokens.push({ type: "operator", value: operator, start, end: index, separated });
      separated = false;
      continue;
    }

    if (SINGLE_CHARACTER_OPERATORS.has(character)) {
      index += 1;
      tokens.push({ type: "operator", value: character, start, end: index, separated });
      separated = false;
      continue;
    }

    if ("{}()[];,".includes(character)) {
      index += 1;
      tokens.push({ type: "punctuation", value: character, start, end: index, separated });
      separated = false;
      continue;
    }

    index += 1;
    tokens.push({ type: "punctuation", value: character, start, end: index, separated });
    separated = false;
  }

  return tokens;
}

function requiresOperatorSeparator(previous, current) {
  if (previous.type !== "operator" || current.type !== "operator") return false;
  const combined = previous.value + current.value;
  if (combined.startsWith("//") || combined.startsWith("/*")) return true;

  return MULTI_CHARACTER_OPERATORS.some((operator) =>
    combined.startsWith(operator) && operator.length > previous.value.length
  );
}

function needsSpace(previous, current) {
  if (!previous) return false;
  if (WORD_TYPES.has(previous.type) && WORD_TYPES.has(current.type)) return true;
  if (requiresOperatorSeparator(previous, current)) return true;
  if (previous.type === "number" && current.value === "." && current.separated) return true;
  if ([")", "]"].includes(previous.value) && WORD_TYPES.has(current.type) && current.separated) return true;
  if (previous.type === "operator" && [">", ">>", ">>>"].includes(previous.value) && current.type === "word" && current.separated) return true;
  return false;
}

export function minifyJava(source, { preserveComments = false, preserveSpaces = false } = {}) {
  const tokens = tokenizeJava(source);
  let output = "";
  let previous = null;
  let separated = false;

  function appendSpace() {
    if (output && !/[\s]$/.test(output)) output += " ";
  }

  for (const token of tokens) {
    if (token.type === "space") {
      separated = true;
      continue;
    }

    if (token.type === "lineComment" || token.type === "blockComment") {
      separated = true;
      if (!preserveComments) continue;

      if (preserveSpaces) appendSpace();
      output += token.value;
      if (token.type === "lineComment") {
        output = output.replace(/[ \t]+$/, "") + "\n";
        previous = null;
        separated = false;
      }
      continue;
    }

    if ((previous && needsSpace(previous, token)) || (preserveSpaces && separated)) {
      appendSpace();
    }
    output += token.value;
    previous = token;
    separated = false;
  }

  return output.trim();
}

function isLabelColon(tokens, index) {
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const value = tokens[cursor].value;
    if (value === "?") return false;
    if (value === "case" || value === "default") return true;
    if (["{", "}", ";"].includes(value)) return false;
  }
  return false;
}

export function formatJava(source, { indentType = "space", indentSize = 4 } = {}) {
  const tokens = tokenizeJava(source).filter((token) => token.type !== "space");
  const unit = (indentType === "tab" ? "\t" : " ").repeat(Number(indentSize));
  let output = "";
  let indentLevel = 0;
  let parenthesisDepth = 0;
  let bracketDepth = 0;
  let atLineStart = true;
  let previous = null;

  function trimLineEnd() {
    output = output.replace(/[ \t]+$/, "");
  }

  function newline() {
    trimLineEnd();
    if (output && !output.endsWith("\n")) output += "\n";
    atLineStart = true;
  }

  function space() {
    if (!atLineStart && !/[\s]$/.test(output)) output += " ";
  }

  function write(value) {
    if (atLineStart) {
      output += unit.repeat(indentLevel);
      atLineStart = false;
    }
    output += value;
  }

  function writeSpaced(value) {
    space();
    write(value);
  }

  function nextCodeValue(index) {
    for (let cursor = index + 1; cursor < tokens.length; cursor += 1) {
      if (!["lineComment", "blockComment"].includes(tokens[cursor].type)) return tokens[cursor].value;
    }
    return "";
  }

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const value = token.value;
    const nextValue = nextCodeValue(index);

    if (token.type === "lineComment" || token.type === "blockComment") {
      if (!atLineStart) space();
      write(value);
      newline();
      previous = token;
      continue;
    }

    if (value === "{") {
      if (!atLineStart) space();
      write("{");
      indentLevel += 1;
      newline();
    } else if (value === "}") {
      if (!atLineStart) newline();
      indentLevel = Math.max(0, indentLevel - 1);
      write("}");
      if (["else", "catch", "finally", "while"].includes(nextValue)) {
        space();
      } else if (![";", ",", ")", "]", "."].includes(nextValue)) {
        newline();
      }
    } else if (value === ";") {
      write(";");
      if (parenthesisDepth === 0) newline();
      else space();
    } else if (value === "(") {
      if (previous && CONTROL_PARENTHESES_KEYWORDS.has(previous.value)) space();
      write("(");
      parenthesisDepth += 1;
    } else if (value === ")") {
      write(")");
      parenthesisDepth = Math.max(0, parenthesisDepth - 1);
    } else if (value === "[") {
      write("[");
      bracketDepth += 1;
    } else if (value === "]") {
      write("]");
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (value === ",") {
      write(",");
      space();
    } else if (value === "." || value === "::" || value === "...") {
      write(value);
    } else if (value === ":") {
      if (isLabelColon(tokens, index)) {
        write(":");
        newline();
      } else {
        writeSpaced(":");
        space();
      }
    } else if (value === "?") {
      writeSpaced("?");
      space();
    } else if (value === "@") {
      if (previous?.type === "word") space();
      write("@");
    } else if (value === "*" && (previous?.value === "." || nextValue === ";")) {
      write("*");
    } else if (token.type === "operator" && !["++", "--", "!", "~"].includes(value)) {
      writeSpaced(value);
      space();
    } else {
      if (previous && (needsSpace(previous, token) || [")", "]"].includes(previous.value) && WORD_TYPES.has(token.type))) {
        space();
      }
      write(value);
      if (token.type === "textBlock" && value.endsWith("\n")) atLineStart = true;
    }

    previous = token;
  }

  return output.trim();
}

export function validateJava(source) {
  if (typeof source !== "string" || !source.trim()) {
    return { valid: false, error: "Java 代码不能为空" };
  }

  let tokens;
  try {
    tokens = tokenizeJava(source);
  } catch (error) {
    return { valid: false, error: error instanceof Error ? error.message : String(error) };
  }

  const stack = [];
  const pairs = new Map([[")", "("], ["]", "["], ["}", "{"]]);
  const names = { "(": "圆括号", "[": "方括号", "{": "花括号" };

  for (const token of tokens) {
    if (["(", "[", "{"].includes(token.value)) {
      stack.push(token);
      continue;
    }
    if (pairs.has(token.value)) {
      const opening = stack.pop();
      if (!opening || opening.value !== pairs.get(token.value)) {
        return {
          valid: false,
          error: `括号不匹配：在 ${getLocation(source, token.start).line} 行发现多余的 ${token.value}`,
        };
      }
    }
  }

  if (stack.length) {
    const opening = stack[stack.length - 1];
    const location = getLocation(source, opening.start);
    return {
      valid: false,
      error: `${names[opening.value]}未闭合：第 ${location.line} 行，第 ${location.column} 列`,
    };
  }

  return { valid: true, error: null };
}
