const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
require("./register.cjs");

function form() {
  const customer = {
    id: "member",
    first_name: "Amina",
    last_name: "Omondi",
    email: "old@example.com",
    phone: null,
  };
  const sent = [],
    saved = [],
    states = [];
  let cursor = 0;
  const jsx = (type, props) => ({ type, props });
  const mocks = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useState(value) {
        const index = cursor++;
        if (!(index in states)) states[index] = value;
        return [
          states[index],
          (next) => {
            states[index] = next;
          },
        ];
      },
      useRef(value) {
        return { current: value };
      },
      useEffect() {},
    },
    "react-native": {
      View: "View",
      useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
    },
    "@/auth/AuthProvider": {
      useAuth: () => ({ updateProfile: async (input) => saved.push(input) }),
    },
    "@/auth/api": {
      authApi: { requestEmailCode: async (email) => sent.push(email) },
    },
    "@/auth/profile": require("../src/auth/profile.ts"),
    "@/components/ui/Input": { Input: "Input" },
    "@/components/ui/Button": { Button: "Button" },
    "@/components/ui/Typography": { Text: "Text" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/theme/tokens": { tokens: { space: {} } },
    zod: require("zod"),
  };
  const context = {
    exports: {},
    require: (id) => {
      assert.ok(id in mocks, id);
      return mocks[id];
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/account/ProfileDetailsForm.tsx", "utf8"),
      {
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    context,
  );
  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap(nodes);
    return node?.props ? [node, ...nodes(node.props.children)] : [];
  }
  function get(label) {
    cursor = 0;
    return nodes(context.exports.ProfileDetailsForm({ customer })).find(
      (n) => n.props.label === label,
    )?.props;
  }
  return { get, sent, saved };
}

test("email changes request a code before saving and never include a password in profile updates", async () => {
  const { get, sent, saved } = form();
  assert.equal(get("Current password"), undefined);
  get("Sign-in email").onChangeText("New@Example.com");
  assert.equal(get("Current password").secureTextEntry, true);
  get("Current password").onChangeText("test-only");
  get("Send code").onPress();
  await new Promise(setImmediate);
  assert.deepEqual(sent, ["new@example.com"]);
  assert.equal(saved.length, 0);
  assert.equal(get("Current password"), undefined);
  get("Verification code").onChangeText("012345");
  get("Confirm & save").onPress();
  await new Promise(setImmediate);
  assert.equal(saved[0].email_change.email, "new@example.com");
  assert.equal(saved[0].email_change.code, "012345");
  assert.ok(!JSON.stringify(saved).includes("test-only"));
});

test("editing the address invalidates a pending code and reset restores the original login", async () => {
  const { get, saved } = form();
  get("Sign-in email").onChangeText("new@example.com");
  get("Current password").onChangeText("test-only");
  get("Send code").onPress();
  await new Promise(setImmediate);
  get("Verification code").onChangeText("012345");
  get("Sign-in email").onChangeText("other@example.com");
  assert.equal(get("Verification code"), undefined);
  assert.equal(get("Current password").value, "");
  get("Reset").onPress();
  assert.equal(get("Sign-in email").value, "old@example.com");
  assert.equal(saved.length, 0);
});
