const XSD_NAMESPACE = "http://www.w3.org/2001/XMLSchema";
const SKIPPED_STRUCTURE_NODES = new Set(["annotation", "documentation", "appinfo"]);

export const SAMPLE_XSD = `<?xml version="1.0" encoding="UTF-8"?>
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="https://example.com/library" xmlns:lib="https://example.com/library" elementFormDefault="qualified">
  <xs:annotation>
    <xs:documentation>图书馆约束示例</xs:documentation>
  </xs:annotation>
  <xs:element name="library">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="book" minOccurs="0" maxOccurs="unbounded">
          <xs:complexType>
            <xs:sequence>
              <xs:element name="title" type="xs:string" />
              <xs:element name="author" type="xs:string" minOccurs="0" />
              <xs:element name="price" type="xs:decimal" />
            </xs:sequence>
            <xs:attribute name="isbn" type="xs:string" use="required" />
          </xs:complexType>
        </xs:element>
      </xs:sequence>
      <xs:attribute name="version" type="xs:string" fixed="1.0" />
    </xs:complexType>
  </xs:element>
</xs:schema>`;

function escapeText(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttribute(value) {
  return escapeText(value)
    .replace(/"/g, "&quot;")
    .replace(/\t/g, "&#9;")
    .replace(/\n/g, "&#10;")
    .replace(/\r/g, "&#13;");
}

function getChildElements(node) {
  return Array.from(node.childNodes || []).filter((child) => child.nodeType === 1);
}

function getSerializableChildren(node) {
  return Array.from(node.childNodes || []).filter((child) => {
    return !(child.nodeType === 3 && !child.nodeValue.trim());
  });
}

function serializeNode(node, depth = 0) {
  const indentation = "  ".repeat(depth);

  if (node.nodeType === 3) return `${indentation}${escapeText(node.nodeValue)}`;
  if (node.nodeType === 4) return `${indentation}<![CDATA[${node.nodeValue}]]>`;
  if (node.nodeType === 7) return `${indentation}<?${node.target}${node.data ? ` ${node.data}` : ""}?>`;
  if (node.nodeType === 8) return `${indentation}<!--${node.nodeValue}-->`;
  if (node.nodeType === 10) return `${indentation}<!DOCTYPE ${node.name}>`;
  if (node.nodeType !== 1) return "";

  const attributes = Array.from(node.attributes || [])
    .map((attribute) => ` ${attribute.name}="${escapeAttribute(attribute.value)}"`)
    .join("");
  const tagName = node.tagName;
  const children = getSerializableChildren(node);

  if (children.length === 0) {
    return `${indentation}<${tagName}${attributes}/>`;
  }

  if (children.length === 1 && children[0].nodeType === 3) {
    return `${indentation}<${tagName}${attributes}>${escapeText(children[0].nodeValue)}</${tagName}>`;
  }

  const content = children.map((child) => serializeNode(child, depth + 1)).join("\n");
  return `${indentation}<${tagName}${attributes}>\n${content}\n${indentation}</${tagName}>`;
}

function buildTree(element, depth, state) {
  const localName = element.localName || element.tagName.split(":").pop();
  const attributes = Array.from(element.attributes || []).map((attribute) => ({
    name: attribute.name,
    value: attribute.value,
  }));
  const nameAttribute = element.getAttribute("name") || element.getAttribute("ref");
  const node = {
    id: `node-${state.nextId}`,
    tagName: element.tagName,
    localName,
    name: nameAttribute || localName,
    attributes,
    depth,
    children: [],
  };

  state.nextId += 1;
  state.stats.totalNodes += 1;
  state.stats.maxDepth = Math.max(state.stats.maxDepth, depth);
  if (localName === "element") state.stats.elements += 1;
  if (localName === "complexType") state.stats.complexTypes += 1;
  if (localName === "simpleType") state.stats.simpleTypes += 1;
  if (localName === "attribute") state.stats.attributes += 1;

  node.children = getChildElements(element)
    .filter((child) => {
      const childLocalName = child.localName || child.tagName.split(":").pop();
      return !(child.namespaceURI === XSD_NAMESPACE && SKIPPED_STRUCTURE_NODES.has(childLocalName));
    })
    .map((child) => buildTree(child, depth + 1, state));

  return node;
}

function normalizeParserError(parserError) {
  const message = parserError?.textContent?.replace(/\s+/g, " ").trim();
  if (!message) return "未知 XML 语法错误";
  return message.length > 320 ? `${message.slice(0, 320)}…` : message;
}

export function parseXsd(xmlText, DOMParserImplementation = globalThis.DOMParser) {
  if (typeof xmlText !== "string" || !xmlText.trim()) {
    throw new Error("XML 文件内容为空，请选择包含 XSD 约束的文件。");
  }
  if (!DOMParserImplementation) {
    throw new Error("当前浏览器不支持 XML 解析，请使用最新版 Chrome、Edge、Firefox 或 Safari。");
  }

  const source = xmlText.replace(/^\uFEFF/, "").trim();
  const document = new DOMParserImplementation().parseFromString(source, "application/xml");
  const parserError = document.querySelector?.("parsererror") ||
    (document.documentElement?.localName === "parsererror" ? document.documentElement : null);

  if (parserError) {
    throw new Error(`XML 格式解析失败：${normalizeParserError(parserError)}`);
  }

  const rootElement = document.documentElement;
  const rootLocalName = rootElement?.localName || rootElement?.tagName?.split(":").pop();
  if (!rootElement || rootLocalName !== "schema" || rootElement.namespaceURI !== XSD_NAMESPACE) {
    throw new Error("文件不是有效的 XSD：根元素必须是 XML Schema 命名空间下的 <xs:schema>。");
  }

  const state = {
    nextId: 0,
    stats: {
      totalNodes: 0,
      elements: 0,
      complexTypes: 0,
      simpleTypes: 0,
      attributes: 0,
      maxDepth: 0,
    },
  };
  const root = buildTree(rootElement, 0, state);
  const declaration = source.match(/^(<\?xml[\s\S]*?\?>)/)?.[1];
  const body = getSerializableChildren(document)
    .map((node) => serializeNode(node))
    .filter(Boolean)
    .join("\n");

  return {
    root,
    formattedXml: declaration ? `${declaration}\n${body}` : body,
    stats: state.stats,
  };
}
