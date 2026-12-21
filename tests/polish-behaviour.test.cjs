require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  cardPageForPath,
  parseCardPages,
} = require("../src/features/account/card-pages.ts");
const {
  celebrationPieces,
  gracefulFall,
} = require("../src/components/ui/celebration-motion.ts");
const { installTunnelRecovery } = require("../scripts/tunnel-recovery.cjs");

test("page colour choices apply only to recognised customer pages", () => {
  assert.equal(cardPageForPath("/(tabs)/custom"), "diy");
  assert.equal(cardPageForPath("/product/chocolate"), "shop");
  assert.equal(cardPageForPath("/order/APP-123"), "orders");
  assert.equal(cardPageForPath("/workspace"), null);
  assert.equal(cardPageForPath("/sign-in"), null);
  assert.deepEqual(
    parseCardPages('{"home":true,"orders":false,"workspace":true}'),
    { home: true },
  );
  assert.deepEqual(parseCardPages("corrupt"), {});
});
test("confetti launches from both sides, followed by a layered metallic shower", () => {
  const pieces = celebrationPieces();
  assert.equal(pieces.length, 720);
  assert.equal(celebrationPieces(true).length, 72);
  const first = pieces.filter((p) => !p.shower);
  const shower = pieces.filter((p) => p.shower);
  assert.equal(first.filter((p) => p.side === 1).length, first.length / 2);
  assert.ok(
    Math.max(...first.map((p) => p.delay)) <
      Math.min(...shower.map((p) => p.delay)),
  );
  assert.ok(shower.length > 200);
  assert.deepEqual([...new Set(pieces.map((p) => p.depth))], [0, 1, 2]);
  const sizes = (depth) =>
    pieces.filter((p) => p.depth === depth).map((p) => p.size);
  assert.ok(Math.max(...sizes(0)) < Math.min(...sizes(2)));
  assert.deepEqual(
    new Set(pieces.map((p) => p.color)),
    new Set(["#EC008C", "#00AEEF", "#FF74BA", "#6BD7FF", "#BBC7DB"]),
  );
  assert.ok(
    pieces.every((p) => p.end > p.delay && p.end <= 1 && p.color !== p.reverse),
  );
  assert.ok(new Set(pieces.map((p) => p.end)).size > 200);
  assert.ok(Math.abs(gracefulFall(0, 400, 844)) === 0);
  assert.equal(gracefulFall(1, 400, 844), 844);
  assert.ok(
    Math.abs(
      gracefulFall(0.27999, 400, 844) - gracefulFall(0.28001, 400, 844),
    ) < 1,
  );
});
function tunnel() {
  let callback,
    timer,
    calls = 0,
    messages = [];
  const instance = {
    connect: async (options) => {
      callback = options.onStatusChange;
      callback("connected");
      return "https://same.exp.direct";
    },
    kill: async () => {
      callback?.("closed");
    },
  };
  class FakeNgrok {
    async connectToNgrokInternalAsync(client) {
      return client.connect({ onStatusChange() {} });
    }
    async _connectToNgrokAsync() {
      calls++;
      await this.stopAsync();
      return this.connectToNgrokInternalAsync(instance);
    }
    async stopAsync() {
      await instance.kill();
    }
  }
  installTunnelRecovery(FakeNgrok, {
    log() {},
    report: (m) => messages.push(m),
    schedule: (fn) => {
      timer = fn;
      return 1;
    },
    cancel: () => {
      timer = null;
    },
  });
  return {
    owner: new FakeNgrok(),
    instance,
    get callback() {
      return callback;
    },
    get timer() {
      return timer;
    },
    get calls() {
      return calls;
    },
    messages,
  };
}
test("tunnel reconnects in place and explicit shutdown cancels scheduled recovery", async () => {
  const t = tunnel();
  await t.owner._connectToNgrokAsync();
  t.callback("closed");
  const recover = t.timer;
  assert.equal(typeof recover, "function");
  await recover();
  assert.equal(t.calls, 2);
  assert.equal(t.owner.serverUrl, "https://same.exp.direct");
  assert.equal(t.messages[0].type, "cakecity:tunnel-reconnected");
  t.callback("closed");
  await t.owner.stopAsync();
  assert.equal(t.timer, null);
});
