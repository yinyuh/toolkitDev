import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { parseXsd } from "../src/utils/xsd-parser.js";
import {
  calculateFitTransform,
  layoutXsdTree,
  NODE_HEIGHT,
  VERTICAL_GAP,
} from "../src/utils/xsd-tree-layout.js";

const DOMParser = new JSDOM("").window.DOMParser;
const sample = `<?xml version="1.0" encoding="UTF-8"?>
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <xs:annotation><xs:documentation>示例约束</xs:documentation></xs:annotation>
  <xs:element name="library">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="book" minOccurs="0" maxOccurs="unbounded" />
      </xs:sequence>
      <xs:attribute name="version" type="xs:string" use="required" />
    </xs:complexType>
  </xs:element>
</xs:schema>`;

test("parses XSD structure and skips annotation-only nodes", () => {
  const result = parseXsd(sample, DOMParser);
  assert.equal(result.root.tagName, "xs:schema");
  assert.equal(result.root.children.length, 1);
  assert.equal(result.root.children[0].name, "library");
  assert.equal(result.stats.elements, 2);
  assert.equal(result.stats.complexTypes, 1);
  assert.equal(result.stats.attributes, 1);
  assert.ok(result.stats.totalNodes >= 5);
});

test("formats XML source with declaration and stable indentation", () => {
  const result = parseXsd(sample, DOMParser);
  assert.ok(result.formattedXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<xs:schema'));
  assert.ok(result.formattedXml.includes('\n  <xs:element name="library">'));
  assert.ok(result.formattedXml.includes('\n    <xs:complexType>'));
  assert.ok(result.formattedXml.includes('<xs:documentation>示例约束</xs:documentation>'));
});

test("rejects empty input, malformed XML and non-XSD roots", () => {
  assert.throws(() => parseXsd("", DOMParser), /文件内容为空/);
  assert.throws(
    () => parseXsd('<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:element></xs:schema>', DOMParser),
    /XML 格式解析失败/,
  );
  assert.throws(() => parseXsd("<root />", DOMParser), /根元素必须是/);
});

function createTree() {
  return {
    id: "root",
    children: [
      { id: "child-a", children: [], depth: 1 },
      { id: "child-b", children: [], depth: 1 },
    ],
    depth: 0,
  };
}

test("lays out parents at the vertical center of visible children", () => {
  const layout = layoutXsdTree(createTree());
  const root = layout.nodes.find((node) => node.id === "root");
  const first = layout.nodes.find((node) => node.id === "child-a");
  const second = layout.nodes.find((node) => node.id === "child-b");

  assert.equal(layout.nodes.length, 3);
  assert.equal(layout.edges.length, 2);
  assert.equal(second.y - first.y, NODE_HEIGHT + VERTICAL_GAP);
  assert.equal(root.y, (first.y + second.y) / 2);
});

test("collapsing a node hides descendants and recomputes content size", () => {
  const expanded = layoutXsdTree(createTree());
  const collapsed = layoutXsdTree(createTree(), new Set(["root"]));
  assert.equal(collapsed.nodes.length, 1);
  assert.equal(collapsed.edges.length, 0);
  assert.ok(collapsed.height < expanded.height);
});

test("calculates a centered fit transform with bounded zoom", () => {
  const fit = calculateFitTransform(800, 400, 400, 400, { padding: 0 });
  assert.equal(fit.zoom, 0.5);
  assert.equal(fit.x, 0);
  assert.equal(fit.y, 100);

  const empty = calculateFitTransform(0, 0, 400, 300);
  assert.deepEqual(empty, { zoom: 1, x: 0, y: 0 });
});
