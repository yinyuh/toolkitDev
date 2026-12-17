import test from "node:test";
import assert from "node:assert/strict";
import {
  formatJava,
  minifyJava,
  validateJava,
} from "../src/utils/java-formatter.js";

test("minifies a Java class without changing ordinary tokens", () => {
  const source = `public class Hello {
    // greeting
    public static void main(String[] args) {
      String message = "Hello, world";
      int value = 1;
      value++;
      value = value + ++value;
      System.out.println(message);
    }
  }`;
  assert.equal(
    minifyJava(source),
    'public class Hello{public static void main(String[] args){String message="Hello, world";int value=1;value++;value=value+ ++value;System.out.println(message);}}',
  );
});

test("preserves strings, character literals and comment markers inside them", () => {
  const source = String.raw`String url = "https://example.com/a//b";
char quote = '\'';
String escaped = "\"";
String commentText = "/* not a comment */";`;
  assert.equal(
    minifyJava(source),
    String.raw`String url="https://example.com/a//b";char quote='\'';String escaped="\"";String commentText="/* not a comment */";`,
  );
});

test("preserves text block content and line breaks exactly", () => {
  const textBlock = '"""\n  <div class="x">// keep this text</div>\n  """';
  const source = `public class Html {
    String html = ${textBlock};
  }`;
  const compressed = minifyJava(source);
  const formatted = formatJava(source);
  assert.ok(compressed.includes(textBlock));
  assert.ok(formatted.includes(textBlock));
  assert.ok(!compressed.includes("\n  </div>"));
});

test("removes comments but keeps required token boundaries", () => {
  assert.equal(minifyJava("public/* remove */ class/* remove */ A { }"), "public class A{}");
  assert.equal(minifyJava("int/* remove */ value = 1;"), "int value=1;");
});

test("can preserve comments without allowing line comments to consume code", () => {
  const source = "int x = 1; // keep this comment\nint y = 2;";
  assert.equal(
    minifyJava(source, { preserveComments: true }),
    "int x=1;// keep this comment\nint y=2;",
  );
});

test("does not merge increment, decrement or assignment operator boundaries", () => {
  const source = "int a = 1; a = a + ++a; a = a - --a; a = a + +a; a = a - -a; a = a == a;";
  assert.equal(
    minifyJava(source),
    "int a=1;a=a+ ++a;a=a- --a;a=a+ +a;a=a- -a;a=a==a;",
  );
});

test("preserves generic and shift operators but does not invent them from separated tokens", () => {
  const source = "Map<String, List<Integer>> values; int shifted = mask >> 2; int assigned = mask >>>= 1; List < List < String > > names;";
  assert.equal(
    minifyJava(source),
    "Map<String,List<Integer>> values;int shifted=mask>>2;int assigned=mask>>>=1;List<List<String> > names;",
  );
});

test("can normalize rather than remove configurable whitespace", () => {
  const source = "int x = 1; // remove\n x ++ ;";
  assert.equal(
    minifyJava(source, { preserveSpaces: true }),
    "int x = 1; x ++ ;",
  );
});

test("formats classes, control flow and indentation", () => {
  const source = 'package demo; import java.util.*; public class Hello { public static void main(String[] args) { String message="Hello"; if(message!=null){System.out.println(message);}else{message="";} } }';
  const formatted = formatJava(source);
  assert.ok(formatted.includes("package demo;"));
  assert.ok(formatted.includes("import java.util.*;"));
  assert.ok(formatted.includes("public class Hello {"));
  assert.ok(formatted.includes('    public static void main(String[] args) {'));
  assert.ok(formatted.includes('        String message = "Hello";'));
  assert.ok(formatted.includes("        if (message != null) {"));
  assert.ok(formatted.includes("    } else {"));
});

test("supports tab indentation", () => {
  const formatted = formatJava("class A{void run(){int x=1;}}", { indentType: "tab", indentSize: 1 });
  assert.ok(formatted.includes("\n\tvoid run() {"));
  assert.ok(formatted.includes("\n\t\tint x = 1;"));
});

test("does not confuse Java method names with Object prototype properties", () => {
  const source = `class Example {
    String describe(StringBuilder builder) {
      toString();
      valueOf();
      hasOwnProperty();
      return builder.toString();
    }
  }`;
  assert.equal(validateJava(source).valid, true);
});

test("validates lexical closure and delimiter balancing", () => {
  assert.equal(validateJava('public class A { void x() { System.out.println("x"); } }').valid, true);
  assert.equal(validateJava("").valid, false);
  assert.match(validateJava("").error, /不能为空/);
  assert.match(validateJava('String value = "open').error, /未闭合/);
  assert.match(validateJava("/* open").error, /未闭合/);
  assert.match(validateJava('String value = """open').error, /文本块.*未闭合/);
  assert.match(validateJava("class A {").error, /花括号/);
  assert.match(validateJava("class A )").error, /括号/);
});
