const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

// These components put children directly inside native layout views. A single
// explicit JSX space is a text node too, even when it is almost invisible.
const containers = new Set([
  "View",
  "Animated.View",
  "Pressable",
  "ScrollView",
  "Animated.ScrollView",
  "SafeAreaView",
  "KeyboardAvoidingView",
  "TouchableOpacity",
  "TouchableHighlight",
  "LinearGradient",
  "ImageBackground",
  "PriceMotion",
  "Screen",
  "TypingScrollView",
]);

function rawChildren(file, source) {
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TSX,
  );
  const errors = [];
  function visit(node) {
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText(tree);
      if (containers.has(tag)) {
        for (const child of node.children) {
          const expression = ts.isJsxExpression(child) && child.expression;
          // JSX drops indentation across line breaks, but preserves inline spaces.
          const raw = ts.isJsxText(child)
            ? child.text.trim().length > 0 || !/[\r\n]/.test(child.text)
            : expression &&
              ((ts.isStringLiteralLike(expression) &&
                expression.text.length > 0) ||
                ts.isNumericLiteral(expression));
          if (raw) {
            const line =
              tree.getLineAndCharacterOfPosition(child.getStart(tree)).line + 1;
            errors.push(file + ":" + line + " raw text inside " + tag);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return errors;
}

test("native layout guard catches explicit spaces and keeps text spacing intact", () => {
  assert.equal(
    rawChildren("a.tsx", '<PriceMotion>{" "}<Text>100</Text></PriceMotion>')
      .length,
    1,
  );
  assert.equal(
    rawChildren("a.tsx", "<View><Icon/> <Text>Care</Text></View>").length,
    1,
  );
  assert.deepEqual(
    rawChildren("a.tsx", '<View>\n  <Text>From{" "}KES</Text>\n</View>'),
    [],
  );
});

test("native layout views contain no loose text or explicit spaces", () => {
  const errors = [];
  for (const root of ["app", "src"]) {
    for (const entry of fs.readdirSync(root, { recursive: true })) {
      if (!/\.[jt]sx$/.test(entry) || /\.web\.[jt]sx$/.test(entry)) continue;
      const file = path.join(root, entry);
      const code = fs.readFileSync(file, "utf8");
      if (code.includes("<")) errors.push(...rawChildren(file, code));
    }
  }
  assert.deepEqual(errors, []);
});
