require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  typingOffset,
  keyboardOverlap,
} = require("../src/components/ui/typing-offset.ts");
test("focus clears the keyboard on iOS and the resized viewport on Android", () => {
  assert.equal(typingOffset(0, 100, 700, 510, 52, 500), 90);
  assert.equal(typingOffset(0, 100, 400, 510, 52, 500), 90);
  assert.equal(typingOffset(0, 100, 400, 510, 52), 90);
});
test("sheet footers and fields above the visible area are respected", () => {
  assert.equal(typingOffset(100, 200, 200, 340, 52, 500), 120);
  assert.equal(typingOffset(100, 200, 200, 180, 52, 500), 52);
  assert.equal(typingOffset(100, 200, 200, 244, 52, 500), 100);
  assert.equal(typingOffset(0, 100, 100, 90, 64), 0);
});

test("the last input gets extra scroll space only for an overlapping keyboard", () => {
  assert.equal(keyboardOverlap(100, 700, 500), 300);
  assert.equal(keyboardOverlap(100, 400, 500), 0);
  assert.equal(keyboardOverlap(100, 370, 500), 0);
  assert.equal(keyboardOverlap(100, 700), 0);
  assert.equal(typingOffset(50, 200, 140, 200, 180, 340), 50);
});
