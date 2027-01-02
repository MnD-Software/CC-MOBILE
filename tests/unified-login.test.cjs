require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { unifiedLogin } = require("../src/auth/unified-login.ts");

test("ordinary customer sign-in stays first and never calls Odoo after success", async () => {
  const calls = [];
  const result = await unifiedLogin(" User@Example.com ", "password", {
    ridersEnabled: true,
    customer: async (value) => calls.push(value),
    rider: async () => {
      throw new Error("Unexpected Odoo call");
    },
  });
  assert.equal(result, "customer");
  assert.deepEqual(calls, ["user@example.com"]);
});
test("phone rider uses the normal login and normalizes Kenyan numbers", async () => {
  const calls = [];
  const result = await unifiedLogin("0712345678", "password", {
    ridersEnabled: true,
    customer: async () => {
      throw new Error("Unexpected customer call");
    },
    rider: async (value) => calls.push(value),
  });
  assert.equal(result, "rider");
  assert.deepEqual(calls, ["254712345678"]);
});
test("email rider falls back only after an explicit customer authentication rejection", async () => {
  let tried = false;
  const result = await unifiedLogin("rider@example.com", "password", {
    ridersEnabled: true,
    customer: async () => {
      throw { status: 401 };
    },
    rider: async () => {
      tried = true;
    },
  });
  assert.equal(result, "rider");
  assert.equal(tried, true);
  for (const status of [403, 429, 500, undefined]) {
    tried = false;
    await assert.rejects(
      unifiedLogin("rider@example.com", "password", {
        ridersEnabled: true,
        customer: async () => {
          throw Object.assign(new Error("Unavailable"), { status });
        },
        rider: async () => {
          tried = true;
        },
      }),
    );
    assert.equal(tried, false);
  }
});
test("invalid account errors do not reveal the rider role", async () => {
  await assert.rejects(
    unifiedLogin("user@example.com", "password", {
      ridersEnabled: true,
      customer: async () => {
        throw { status: 401 };
      },
      rider: async () => {
        throw { status: 403 };
      },
    }),
    /Check your login and password/,
  );
});

test("a valid phone in a disconnected preview reports configuration rather than invalid input", async () => {
  await assert.rejects(
    unifiedLogin("0712345678", "password", {
      ridersEnabled: false,
      customer: async () => {
        throw new Error("Unexpected request");
      },
      rider: async () => {
        throw new Error("Unexpected request");
      },
    }),
    /Reopen the latest preview/,
  );
});

test("direct rider mode preserves assigned CCOS IDs and never sends them to the customer service", async () => {
  for (const id of [
    "0712345678",
    "254712345678",
    "+254712345678",
    "Dispatch-A7",
    "Rider@Example.com",
  ]) {
    const calls = [];
    assert.equal(
      await unifiedLogin(" " + id + " ", " secret ", {
        exactRiderLogin: true,
        ridersEnabled: true,
        customer: async () => assert.fail("customer request"),
        rider: async (...args) => calls.push(args),
      }),
      "rider",
    );
    assert.deepEqual(calls, [[id, " secret "]]);
  }
});
test("formatted mobile numbers use one rider request and never retry a rejected password", async () => {
  let calls = 0;
  await assert.rejects(
    unifiedLogin("+254 (712) 345-678", "bad", {
      ridersEnabled: true,
      customer: async () => assert.fail("wrong route"),
      rider: async (id) => {
        calls++;
        assert.equal(id, "254712345678");
        throw new Error("rejected");
      },
    }),
    /rejected/,
  );
  assert.equal(calls, 1);
});
