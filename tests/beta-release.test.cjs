const { test } = require("node:test");
const assert = require("node:assert/strict");
const { releaseProblems } = require("../scripts/release-config.cjs");
const projectId = require("../app.json").expo.extra.eas.projectId;

test("TestFlight beta refuses a missing API and the live API, including alternate paths", () => {
  for (const api of [
    "",
    "https://cc-mobile-1.onrender.com",
    "https://cc-mobile-1.onrender.com/v1",
    "http://localhost:8010",
  ]) {
    assert.ok(
      releaseProblems({ EXPO_PUBLIC_API_URL: api }, "beta", projectId).length,
    );
  }
  assert.deepEqual(
    releaseProblems(
      { EXPO_PUBLIC_API_URL: "https://cakecity-beta.onrender.com" },
      "beta",
      projectId,
    ),
    [],
  );
});

test("beta uses a separate update channel and store distribution without a live API fallback", () => {
  const beta = require("../eas.json").build.beta;
  assert.equal(beta.distribution, "store");
  assert.equal(beta.channel, "beta");
  assert.equal(beta.extends, undefined);
  assert.equal(beta.env.EXPO_PUBLIC_API_URL, undefined);
  assert.equal(beta.autoIncrement, true);
});
