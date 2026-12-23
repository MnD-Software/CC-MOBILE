const { test } = require("node:test");
const assert = require("node:assert/strict");
const { releaseProblems } = require("../scripts/release-config.cjs");
const projectId = require("../app.json").expo.extra.eas.projectId;
const { previewOrigin } = require("../scripts/testflight.cjs");

test("shared TestFlight inherits Android's API and submits the matching signed build", () => {
  const { build, submit } = require("../eas.json");
  const shared = build.testflight;
  assert.equal(shared.extends, "preview");
  assert.equal(shared.distribution, "store");
  assert.equal(shared.channel, "testflight");
  assert.equal(shared.ios.simulator, false);
  assert.equal(shared.env.CAKECITY_BUILD_PROFILE, "testflight");
  assert.equal(shared.env.EXPO_PUBLIC_API_URL, undefined);
  assert.ok(submit.testflight.ios);
  assert.equal(
    require("../package.json").scripts["build:ios:testflight"],
    "eas build --platform ios --profile testflight --auto-submit",
  );
  const env = { ...build.preview.env, ...shared.env };
  assert.deepEqual(releaseProblems(env, undefined, projectId), []);
  for (const url of ["", "https://different.onrender.com"]) {
    assert.ok(
      releaseProblems(
        { ...env, EXPO_PUBLIC_API_URL: url },
        undefined,
        projectId,
      ).length,
    );
  }
});

test("TestFlight reads only the preview origin and refuses ambiguous or live targets", () => {
  const preview = "EXPO_PUBLIC_API_URL=https://pilot.onrender.com/";
  assert.equal(
    previewOrigin(
      "Environment: preview\r\n\u001b[1mEXPO_PUBLIC_API_URL\u001b[22m=https://pilot.onrender.com/\r\n",
    ),
    "https://pilot.onrender.com",
  );
  for (const output of [
    "No variables found for this environment.",
    preview + "\n" + preview,
    "EXPO_PUBLIC_API_URL=https://cc-mobile-1.onrender.com",
    "EXPO_PUBLIC_API_URL=https://user:pass@pilot.onrender.com",
    "EXPO_PUBLIC_API_URL=*****",
  ]) {
    assert.throws(() => previewOrigin(output));
  }
});

test("TestFlight beta refuses a missing API and the live API, including alternate paths", () => {
  for (const api of [
    "",
    "https://cc-mobile-1.onrender.com",
    "https://cc-mobile-1.onrender.com/v1",
    "https://cc-mobile-1.onrender.com.",
    "https://cakecity-beta.onrender.com/v1",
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
