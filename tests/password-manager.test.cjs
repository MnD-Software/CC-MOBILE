const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function load(platform, env) {
  const file =
    "src/features/auth/password-manager" +
    (platform === "web" ? ".web" : "") +
    ".ts";
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const context = { exports: {}, ...env };
  vm.runInNewContext(js, context);
  return context.exports.finishPasswordEntry;
}
test("native autofill commits without credentials and tolerates Expo Go or unavailable providers", async () => {
  let calls = 0,
    dismissed = 0;
  for (const platform of ["android", "ios"]) {
    for (const available of [true, false]) {
      const finish = load(platform, {
        require: (name) =>
          name === "expo"
            ? {
                requireOptionalNativeModule: () =>
                  available
                    ? {
                        async commit(...args) {
                          calls++;
                          assert.equal(args.length, 0);
                          throw new Error("unavailable");
                        },
                      }
                    : null,
              }
            : {
                Platform: { OS: platform },
                Keyboard: {
                  dismiss() {
                    dismissed++;
                  },
                },
              },
      });
      await finish("sample@example.invalid", "sample");
    }
  }
  assert.equal(calls, 1);
  assert.equal(dismissed, 4);
});

test("the browser only receives a confirmed identifier on a secure origin and can decline saving", async () => {
  const attempts = [];
  const window = {
    isSecureContext: false,
    PasswordCredential: class {
      constructor(value) {
        this.id = value.id;
      }
    },
  };
  const finish = load("web", {
    window,
    navigator: {
      credentials: {
        async store(data) {
          attempts.push(data.id);
          throw new Error("declined");
        },
      },
    },
  });
  await finish("sample@example.invalid", "sample");
  window.isSecureContext = true;
  await finish("", "sample");
  await finish("sample@example.invalid", "");
  await finish(" sample@example.invalid ", "sample");
  delete window.PasswordCredential;
  await finish("sample@example.invalid", "sample");
  assert.deepEqual(attempts, ["sample@example.invalid"]);
});
