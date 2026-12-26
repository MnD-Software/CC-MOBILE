require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const {
  CELEBRATION_DURATION,
} = require("../src/components/ui/celebration-motion.ts");
const {
  confettiCanvasHtml,
} = require("../src/components/ui/confetti-canvas.ts");

test("lightweight canvas starts once, draws a bounded burst and cancels when hidden", () => {
  const html = confettiCanvasHtml();
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  let draws = 0,
    scheduled = 0,
    callback,
    cancelled = 0;
  const events = {};
  const positions = [];
  const finishes = [];
  const ctx = new Proxy(
    {},
    {
      get: (_, key) =>
        key === "createLinearGradient"
          ? () => {
              const stops = [];
              finishes.push(stops);
              return {
                addColorStop: (offset, color) => stops.push([offset, color]),
              };
            }
          : key === "fillRect"
            ? () => draws++
            : key === "translate"
              ? (x, y) => positions.push([x, y])
              : () => {},
      set: () => true,
    },
  );
  const document = {
    hidden: false,
    getElementById: () => ({ getContext: () => ctx }),
    addEventListener: (key, fn) => (events[key] = fn),
  };
  const window = {};
  vm.runInNewContext(script, {
    window,
    document,
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 3,
    parent: {},
    addEventListener: (key, fn) => (events[key] = fn),
    performance: { now: () => 0 },
    requestAnimationFrame: (fn) => {
      scheduled++;
      callback = fn;
      return scheduled;
    },
    cancelAnimationFrame: () => cancelled++,
  });
  window.startConfetti(0);
  assert.equal(finishes.length, 5 * 2 * 13);
  assert.ok(
    finishes.every((stops) =>
      stops.some(([, color]) => color.includes("255,255,255")),
    ),
  );
  window.startConfetti(0);
  assert.equal(scheduled, 1, "must not replay on a duplicate load message");
  callback(100);
  assert.ok(
    positions.some(([x, y]) => x < 78 && y > 300),
    "left cannon must launch",
  );
  assert.ok(
    positions.some(([x, y]) => x > 312 && y > 300),
    "right cannon must launch",
  );
  draws = 0;
  positions.length = 0;
  callback(CELEBRATION_DURATION * 0.38);
  assert.ok(
    positions.length > 540 && positions.length <= 720,
    `unexpected density: ${positions.length}`,
  );
  assert.ok(
    draws >= positions.length && draws < 900,
    "paper and glints share one drawing pass",
  );
  positions.length = 0;
  callback(CELEBRATION_DURATION * 0.45);
  const meanHeight = () =>
    positions.reduce((sum, [, y]) => sum + y, 0) / positions.length;
  const middle = meanHeight();
  positions.length = 0;
  callback(CELEBRATION_DURATION * 0.72);
  assert.ok(
    meanHeight() > middle + 120,
    "confetti should drift down before fading",
  );
  assert.equal(
    finishes.length,
    130,
    "no additional gradients allocated during animation",
  );
  assert.ok(positions.every((pair) => pair.every(Number.isFinite)));
  positions.length = 0;
  callback(CELEBRATION_DURATION * 0.91);
  assert.ok(
    positions.length > 0 && positions.length < 200,
    "a few pieces trail the main shower",
  );
  document.hidden = true;
  events.visibilitychange();
  assert.equal(cancelled, 1);
  const previous = scheduled;
  callback(CELEBRATION_DURATION + 1);
  assert.equal(scheduled, previous, "must not schedule forever");
  assert.ok(!/https?:\/\//.test(html), "celebration must be offline");
});

test("a gift releases 700 foils in stages, with a long, bounded tail", () => {
  const {
    giftPieces,
    GIFT_DURATION,
  } = require("../src/components/ui/celebration-motion.ts");
  const pieces = giftPieces();
  assert.equal(pieces.length, 700);
  assert.ok(pieces.every((p) => p.delay > 0 && p.end <= 1 && p.end > p.delay));
  assert.ok(
    Math.max(...pieces.filter((p) => !p.shower).map((p) => p.delay)) <
      Math.min(...pieces.filter((p) => p.shower).map((p) => p.delay)),
  );
  assert.ok(pieces.some((p) => p.end > 0.95));
  assert.ok(GIFT_DURATION > CELEBRATION_DURATION);
  assert.ok(confettiCanvasHtml(true).includes(JSON.stringify(pieces)));
});
