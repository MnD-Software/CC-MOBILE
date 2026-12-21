const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

function compile(path) {
  return ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
}
const screen = compile("src/features/auth/AuthScreen.tsx");
const api = compile("src/auth/api.ts");
const settle = () => new Promise((resolve) => setImmediate(resolve));

function openForm(OS, result = { channel: "email", resend_after: 60 }) {
  const hooks = [],
    calls = [],
    registrations = [];
  let index = 0,
    dismissals = 0;
  const jsx = (type, props) => ({ type, props });
  class ApiError extends Error {}
  const modules = {
    react: {
      useState(initial) {
        const i = index++;
        if (!(i in hooks)) hooks[i] = initial;
        return [
          hooks[i],
          (value) => {
            hooks[i] = value;
          },
        ];
      },
      useRef(initial) {
        return (hooks[index++] ??= { current: initial });
      },
      useEffect() {},
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "expo-router": {
      useRootNavigationState: () => ({}),
      useLocalSearchParams: () => ({}),
    },
    "react-native": {
      Platform: { OS },
      Keyboard: { dismiss: () => dismissals++ },
      useWindowDimensions: () => ({ width: 340, height: 660 }),
    },
    "@/theme/ThemeProvider": {
      useTheme: () => ({ colors: {} }),
      useThemedStyles: () => ({}),
    },
    "@/features/account/PinkSimba": { SignupSimba: "wink", PinkSimba: "wave" },
    "@/features/account/PixelSimba": { PixelSimba: "walker" },
    "@/auth/AuthProvider": {
      useAuth: () => ({ register: async (data) => registrations.push(data) }),
    },
    "./password-manager": { finishPasswordEntry: async () => {} },
    "@/api/client": {
      ApiError,
      api: {
        post: async (path, body) => {
          calls.push({ path, ...body });
          if (typeof result === "number")
            throw Object.assign(new ApiError(), { status: result });
          return result;
        },
      },
    },
    zod: require("zod"),
  };
  function run(script) {
    const ctx = { Error, exports: {}, require: (id) => modules[id] ?? {} };
    vm.runInNewContext(script, ctx);
    return ctx.exports;
  }
  modules["@/auth/api"] = run(api);
  const { AuthScreen } = run(screen);
  function render(mode = "register") {
    index = 0;
    const nodes = [];
    function visit(node) {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node?.props) return;
      nodes.push(node);
      visit(node.props.children);
    }
    visit(AuthScreen({ mode }));
    return nodes;
  }
  function field(label) {
    const node = render().find((n) => n.props.label === label);
    assert.ok(node, "Missing " + label);
    return node.props;
  }
  function fill() {
    field("First name").onChangeText(" Amina ");
    field("Last name").onChangeText(" Test ");
    field("Email address").onChangeText(" Amina@example.com\u200b ");
    field("Phone (optional)").onChangeText("+254 (712) 345-678");
    field("Password").onChangeText(" example password ");
  }
  return {
    render,
    field,
    fill,
    calls,
    registrations,
    dismissals: () => dismissals,
  };
}

for (const platform of ["android", "ios"]) {
  test(
    platform +
      " shows both welcome mascots and submits once at each verification step",
    async () => {
      const f = openForm(platform);
      for (const [mode, portrait] of [
        ["register", "wink"],
        ["login", "wave"],
      ]) {
        const nodes = f.render(mode);
        assert.ok(nodes.some((n) => n.type === portrait));
        assert.ok(nodes.some((n) => n.type === "walker" && n.props.welcome));
      }
      f.fill();
      const verify = f.field("Verify email");
      assert.equal(verify.disabled, false);
      if (platform === "android") f.field("Password").onSubmitEditing();
      verify.onPress();
      await settle();
      assert.deepEqual(f.calls, [
        {
          path: "/v1/auth/mobile/code",
          destination: "amina@example.com",
          purpose: "register",
        },
      ]);
      assert.equal(f.registrations.length, 0);
      f.field("Verification code").onChangeText("123 456");
      f.field("Verify and create account").onPress();
      await settle();
      assert.equal(f.dismissals(), 2);
      assert.equal(f.registrations.length, 1);
      assert.deepEqual(
        { ...f.registrations[0] },
        {
          first_name: "Amina",
          last_name: "Test",
          phone: "+254712345678",
          email: "amina@example.com",
          code: "123456",
          password: " example password ",
        },
      );
    },
  );
}
test("unavailable or incompatible email service keeps the form editable without bypassing verification", async () => {
  for (const response of [
    404,
    405,
    503,
    {},
    { channel: "sms", resend_after: 60 },
  ]) {
    const f = openForm("android", response);
    f.fill();
    f.field("Verify email").onPress();
    await settle();
    assert.ok(
      f
        .render()
        .some(
          (n) =>
            n.props.error && /verification|code request/.test(n.props.message),
        ),
    );
    assert.equal(f.field("First name").value.trim(), "Amina");
    assert.equal(f.field("Verify email").disabled, false);
    assert.equal(f.registrations.length, 0);
  }
});
