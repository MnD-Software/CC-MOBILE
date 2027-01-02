const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");
require("./register.cjs");
const phoneHelpers = require("../src/features/auth/signup-phone.ts");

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

function openForm(
  OS,
  result = { channel: "email", resend_after: 60 },
  finishPasswordEntry = async () => {},
  reviewCheckout = false,
) {
  const hooks = [],
    calls = [],
    loginAttempts = [],
    registrations = [];
  let index = 0,
    dismissals = 0;
  const jsx = (type, props) => ({ type, props });
  class ApiError extends Error {}
  const modules = {
    "@/config/env": { env: { reviewCheckout } },
    "./signup-phone": phoneHelpers,
    "./SignupCountryPicker": { SignupCountryPicker: "country-picker" },
    react: {
      useState(initial) {
        const i = index++;
        if (!(i in hooks)) hooks[i] = initial;
        return [
          hooks[i],
          (value) => {
            hooks[i] = typeof value === "function" ? value(hooks[i]) : value;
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
      router: { replace: (path) => calls.push(path) },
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
    "@/features/account/PinkSimba": { SimbaPortrait: "still" },
    "@/features/account/PixelSimba": { PixelSimba: "walker" },
    "@/auth/AuthProvider": {
      useAuth: () => ({
        login: async (email, password) => {
          calls.push("login");
          loginAttempts.push({ email, password });
          throw Object.assign(new ApiError("Too many requests"), {
            status: 429,
            ...result,
          });
        },
        register: async (data) => registrations.push(data),
      }),
    },
    "./password-manager": { finishPasswordEntry },
    "@/components/BrandLogo": { BrandLogo: "logo" },
    "./authArtwork": { authArtwork: (source) => source },
    "@/auth/unified-login": require("../src/auth/unified-login.ts"),
    "@/features/logistics/odoo-rider-api": {
      odooRiderEnabled: true,
      signInRider: async (email, password) => {
        calls.push("rider");
        loginAttempts.push({ email, password });
      },
    },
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
  modules["@/auth/contact-phone"] = run(compile("src/auth/contact-phone.ts"));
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
    field("Phone number").onChangeText("+254 (712) 345-678");
    field("Password").onChangeText(" example password ");
  }
  return {
    render,
    field,
    fill,
    calls,
    loginAttempts,
    registrations,
    dismissals: () => dismissals,
  };
}

test("both account screens reserve the full artwork height, including the cherry and tagline", () => {
  const png = fs.readFileSync("assets/cake-city-logo.png");
  for (const platform of ["ios", "android", "web"]) {
    const form = openForm(platform);
    for (const mode of ["login", "register"]) {
      const frame =
        form.render(mode)[0].props.header.props.children.props.children.props;
      assert.equal(frame.style.flexShrink, 0);
      assert.equal(
        frame.style.height,
        Math.ceil((frame.width * png.readUInt32BE(20)) / png.readUInt32BE(16)),
      );
    }
  }
});

test("sign-up completes even while the optional password manager is waiting", async () => {
  let requests = 0;
  const form = openForm("android", undefined, () => {
    requests++;
    return new Promise(() => {});
  });
  form.fill();
  form.field("Create account").onPress();
  await settle();
  assert.equal(form.registrations.length, 1);
  assert.equal(requests, 1);
  assert.equal(form.field("Create account").loading, false);
});

test("email login uses the final keyboard or autofill value without trimming passwords", async () => {
  for (const platform of ["ios", "android"]) {
    for (const keyboard of [true, false]) {
      const form = openForm(platform);
      const login = form.render("login");
      const field = (label) =>
        login.find((node) => node.props.label === label).props;
      field("Email, phone or username").onChangeText(
        "  Cake\u200b@Example.com\u200e ",
      );
      field("Password").onChangeText(keyboard ? "part" : " final value ");
      if (keyboard)
        field("Password").onSubmitEditing({
          nativeEvent: { text: " final value " },
        });
      else field("Sign in").onPress();
      await settle();
      assert.deepEqual(form.loginAttempts, [
        { email: "cake@example.com", password: " final value " },
      ]);
    }
  }
});

test("the login form hides preview account shortcuts and setup instructions", () => {
  for (const review of [true, false]) {
    const fields = openForm("ios", undefined, undefined, review).render(
      "login",
    );
    assert.ok(fields.some((n) => n.props.label === "Email, phone or username"));
    assert.equal(
      fields.some((n) => n.props.label === "Enter reset code"),
      review,
    );
    assert.ok(
      !fields.some(
        (n) =>
          n.props.label === "Use test customer email" ||
          String(n.props.children).includes("LOGIN.txt"),
      ),
    );
  }
});

test("password pauses are scoped to one login, explain busy networks and leave email codes available", async () => {
  for (const code of ["LOGIN_NETWORK_BUSY", "HTTP_429"]) {
    const form = openForm("ios", { code, retryAfterSeconds: 37 });
    const field = (label) =>
      form.render("login").find((n) => n.props.label === label).props;
    field("Email, phone or username").onChangeText("buyer@example.com");
    field("Password").onChangeText("example");
    const submit = field("Sign in").onPress;
    submit();
    submit();
    await settle();
    assert.deepEqual(form.calls, ["login"]);
    const login = form.render("login");
    assert.ok(
      login.some(
        (n) => n.props.disabled && /^Try again in 3[67]s$/.test(n.props.label),
      ),
    );
    assert.ok(
      login.some((n) =>
        String(n.props.children).includes(
          code === "LOGIN_NETWORK_BUSY"
            ? "Sign-in is busy"
            : "Password sign-in is paused",
        ),
      ),
    );
    field("Email, phone or username").onChangeText("other@example.com");
    assert.equal(field("Sign in").disabled, false);
    field("Email, phone or username").onChangeText("BUYER@example.com");
    login
      .find((n) => n.props.children?.props?.children === "Use email code")
      .props.onPress();
    assert.equal(field("Send email code").disabled, false);
  }
});

for (const os of ["ios", "android"])
  test(os + " entry does not request a password manager unlock", () => {
    const form = openForm(os);
    const login = form.render("login");
    for (const label of ["Email, phone or username", "Password"]) {
      const field = login.find((node) => node.props.label === label).props;
      assert.equal(field.autoComplete, "off");
      assert.equal(field.textContentType, "none");
      assert.equal(field.importantForAutofill, "no");
      if (label === "Password") assert.equal(field.secureTextEntry, true);
    }
    login
      .find((node) => node.props.children?.props?.children === "Use email code")
      .props.onPress();
    const codeLogin = form.render("login");
    assert.equal(
      codeLogin.find((node) => node.props.label === "Email address").props
        .textContentType,
      "username",
    );
  });

test("other password forms keep their password manager hints", () => {
  for (const [platform, mode, hint] of [
    ["ios", "register", "new-password"],
    ["ios", "reset", "new-password"],
    ["android", "register", "new-password"],
    ["web", "login", "current-password"],
  ]) {
    const password = openForm(platform)
      .render(mode)
      .find((node) => node.props.label === "Password").props;
    assert.equal(password.autoComplete, hint);
    assert.equal(password.secureTextEntry, true);
  }
});

for (const platform of ["android", "ios"]) {
  test(
    platform +
      " shows the inline phone field and creates one account without a code",
    async () => {
      const f = openForm(platform);
      for (const mode of ["register", "login"]) {
        const nodes = f.render(mode);
        const tabs = nodes.find(
          (node) => node.props.label === "Account access",
        ).props;
        assert.equal(tabs.value, mode);
        assert.equal(tabs.vivid, true);
        tabs.onChange(mode); // Tapping the active tab must not reset the form or restart Simba.
        assert.equal(nodes.filter((n) => n.type === "still").length, 1);
        assert.ok(!nodes.some((n) => n.type === "walker"));
      }
      f.fill();
      const create = f.field("Create account");
      assert.equal(create.disabled, false);
      assert.equal(f.field("Phone number").keyboardType, "phone-pad");
      assert.equal(f.field("Phone number").leading.props.name, "call-outline");
      if (platform === "android") f.field("Password").onSubmitEditing();
      create.onPress();
      await settle();
      assert.deepEqual(f.calls, []);
      assert.equal(f.dismissals(), 1);
      assert.equal(f.registrations.length, 1);
      assert.deepEqual(
        { ...f.registrations[0] },
        {
          first_name: "Amina",
          last_name: "Test",
          phone: "+254712345678",
          email: "amina@example.com",
          password: " example password ",
        },
      );
    },
  );
}
test("sign-up accepts local and international contact numbers", async () => {
  for (const [raw, expected] of [
    ["0712 345 678", "+254712345678"],
    ["712345678", "+254712345678"],
    ["254712345678", "+254712345678"],
    ["+1 (202) 555-0142", "+12025550142"],
    ["0044 7700 900123", "+447700900123"],
    ["+91 98765 43210", "+919876543210"],
  ]) {
    const f = openForm("android");
    f.fill();
    f.field("Phone number").onChangeText(raw);
    f.field("Create account").onPress();
    await settle();
    assert.equal(f.registrations[0].phone, expected);
  }
});
test("the country picker is sign-up only and switches the dialling code without losing digits", async () => {
  for (const platform of ["ios", "android", "web"]) {
    const f = openForm(platform);
    const picker = (mode) =>
      f.render(mode).find((n) => n.type === "country-picker")?.props;
    assert.equal(picker("login"), undefined);
    assert.equal(picker("register").country, "KE");
    f.fill();
    f.field("Phone number").onChangeText("07700 900123");
    picker("register").onChange("GB");
    assert.equal(f.field("Phone number").value, "07700 900123");
    f.field("Create account").onPress();
    await settle();
    assert.equal(f.registrations[0].phone, "+447700900123");
  }
});

test("country search and pasted numbers use the correct region and prefix", () => {
  const { findCountries, splitSignupPhone, signupPhone } = phoneHelpers;
  assert.equal(findCountries("kenya")[0].prefix, "+254");
  assert.ok(findCountries("+44").some((item) => item.id === "GB"));
  assert.equal(findCountries("254")[0].id, "KE");
  for (const [number, region] of [
    ["+14165550199", "CA"],
    ["+12025550142", "US"],
    ["+390612345678", "IT"],
    ["+447700900123", "GB"],
  ]) {
    const { country, phone } = splitSignupPhone(number, "KE");
    assert.equal(country, region);
    assert.equal(signupPhone(phone, country), number);
  }
});

test("required phone and valid email are checked before creating an account", async () => {
  for (const [label, value] of [
    ["Phone number", ""],
    ["Phone number", "0712"],
    ["Phone number", "+1234567890123456"],
    ["Phone number", "+012345678"],
    ["Email address", "wrong"],
  ]) {
    const f = openForm("android");
    f.fill();
    f.field(label).onChangeText(value);
    f.field("Create account").onPress();
    await settle();
    assert.ok(
      f.render().some((n) => n.props.error && /valid/.test(n.props.message)),
    );
    assert.equal(f.field("First name").value.trim(), "Amina");
    assert.equal(f.field("Create account").disabled, false);
    assert.equal(f.registrations.length, 0);
  }
});

test("recovery offers the saved login route on disabled mail without reporting a sent message", async () => {
  const f = openForm("android", 503);
  const fields = () => f.render("forgot");
  fields()
    .find((n) => n.props.label === "Email address")
    .props.onChangeText("test@example.com");
  fields()
    .find((n) => n.props.label === "Send reset link")
    .props.onPress();
  await settle();
  assert.ok(fields().find((n) => n.props.label === "Try email again"));
  assert.equal(
    fields().some((n) => n.props.label === "Back to sign in"),
    false,
  );
  assert.ok(fields().some((n) => n.props.label === "Return to sign in"));
  assert.ok(!fields().some((n) => n.props.label?.startsWith("Call ")));
});
test("pasted app recovery links submit a single reset token and new password", async () => {
  const f = openForm("ios");
  const fields = () => f.render("reset");
  const token = "a".repeat(43);
  fields()
    .find((n) => n.props.label === "Reset code or link")
    .props.onChangeText("cakecity://reset-password?token=" + token);
  fields()
    .find((n) => n.props.label === "Password")
    .props.onChangeText("fresh password");
  fields()
    .find((n) => n.props.label === "Update password")
    .props.onPress();
  await settle();
  assert.equal(f.calls[0].token, token);
  assert.equal(f.calls[0].path, "/v1/auth/reset-password");
  assert.ok(fields().find((n) => n.props.label === "Back to sign in"));
});

test("one password form automatically routes riders without a second link or role choice", async () => {
  for (const platform of ["android", "ios"]) {
    for (const [typed, expected] of [
      [" Agent-A7 ", "Agent-A7"],
      ["0712 345-678", "254712345678"],
      ["Rider@example.com", "Rider@example.com"],
    ]) {
      const form = openForm(platform, { status: 401 });
      const nodes = form.render("login");
      assert.ok(
        !nodes.some(
          ({ props }) =>
            props.children === "Rider sign in" ||
            props.label === "CCOS login" ||
            props.label === "Sign in to deliveries",
        ),
      );
      const field = (label) => nodes.find((n) => n.props.label === label).props;
      field("Email, phone or username").onChangeText(typed);
      field("Password").onChangeText(" example ");
      field("Sign in").onPress();
      await settle();
      assert.deepEqual(form.calls, [
        ...(typed.includes("@") ? ["login"] : []),
        "rider",
        "/odoo-rider",
      ]);
      assert.deepEqual(form.loginAttempts.at(-1), {
        email: expected,
        password: " example ",
      });
    }
  }
});
