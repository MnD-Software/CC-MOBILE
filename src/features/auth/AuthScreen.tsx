import { AuthFeedback } from "./AuthFeedback";
import { CompactTabs } from "@/components/ui/CompactTabs";
import { searchHeight } from "@/components/ui/search-styles";
import { validContactPhone } from "@/auth/contact-phone";
import type { CountryCode } from "libphonenumber-js/min";
import { SignupCountryPicker } from "./SignupCountryPicker";
import { signupPhone, splitSignupPhone } from "./signup-phone";
import { unifiedLogin } from "@/auth/unified-login";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SimbaPortrait, SimbaPaws } from "@/features/account/PinkSimba";
import { LinearGradient } from "expo-linear-gradient";
import { BrandLogo } from "@/components/BrandLogo";
import { accountDestination } from "@/auth/route-access";
import { takeCustomerRoute } from "@/auth/post-login";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  router,
  useLocalSearchParams,
  useRootNavigationState,
} from "expo-router";
import {
  Keyboard,
  Platform,
  Pressable,
  useWindowDimensions,
  View,
  type TextInputInstance,
} from "react-native";
import { finishPasswordEntry } from "./password-manager";
import { SignatureBackdrop } from "./SignatureBackdrop";
import { authArtwork, onArtworkReady } from "./authArtwork";
import { Text } from "@/components/ui/Typography";
import { z } from "zod";
import { ApiError } from "@/api/client";
import { env } from "@/config/env";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Screen, Notice, ui as baseUi } from "@/components/ui/Commerce";
import { useAuth } from "@/auth/AuthProvider";
import { authApi } from "@/auth/api";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";

function accountKey(value: string) {
  return value
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, "")
    .trim()
    .toLowerCase();
}

function CredentialForm({
  children,
  formRef,
  onSubmit,
}: {
  children: React.ReactNode;
  formRef: React.Ref<HTMLFormElement>;
  onSubmit: () => void;
}) {
  const fields = <View style={{ gap: 12 }}>{children}</View>;
  if (Platform.OS !== "web") return fields;
  return (
    <form
      ref={formRef}
      method="post"
      autoComplete="on"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {fields}
      <button type="submit" hidden />
    </form>
  );
}

export function AuthScreen({
  mode,
  destination,
}: {
  mode: "login" | "register" | "forgot" | "reset";
  destination?: "/rider";
}) {
  const ui = useThemedStyles(baseUi);
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const logoWidth = height < 700 ? 68 : 84;
  const auth = useAuth();
  const [artVersion, setArtVersion] = useState(0);
  useEffect(() => onArtworkReady(() => setArtVersion((v) => v + 1)), []);
  const navigation = useRootNavigationState();
  const submitting = useRef(false);
  const firstField = useRef<TextInputInstance>(null);
  const lastField = useRef<TextInputInstance>(null);
  const phoneField = useRef<TextInputInstance>(null);
  const emailField = useRef<TextInputInstance>(null);
  const passwordField = useRef<TextInputInstance>(null);
  const form = useRef<HTMLFormElement>(null);
  const routed = useRef<string | null>(null);
  const params = useLocalSearchParams<{ token?: string }>();
  const localAccess =
    env.reviewCheckout && (mode === "login" || mode === "register");
  const [needsHelp, setNeedsHelp] = useState(false);
  const [resetCode, setResetCode] = useState(
    typeof params.token === "string" ? params.token : "",
  );
  const [pasteCode, setPasteCode] = useState(!params.token);
  const [email, setEmail] = useState("");
  const [passwordText, setPassword] = useState("");
  // Keyboard submit and autofill can arrive before React renders the last edit.
  const draft = useRef({ email: "", password: "" });
  const [name, setName] = useState("");
  const [last, setLast] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState<CountryCode>("KE");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const serviceError =
    "Sign-in is unavailable right now. Please try later. There’s no need to reset your password.";
  const [success, setSuccess] = useState("");
  const [visible, setVisible] = useState(false);
  const [riderMode, setRiderMode] = useState(false);
  const directRider = mode === "login" && riderMode;
  const [codeLogin, setCodeLogin] = useState(false);
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [resendSeconds, setResendSeconds] = useState(0);
  const byCode = mode === "login" && codeLogin;
  // Native password managers can launch their own device unlock from either field.
  const manualSignIn =
    localAccess || (Platform.OS !== "web" && mode === "login" && !byCode);
  const verifying = byCode && !!sentTo;
  const collage = (mode === "login" || mode === "register") && !verifying;
  useEffect(() => {
    if (!resendAt) return;
    function update() {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setResendSeconds(left);
      if (!left) setResendAt(0);
    }
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);
  function changeMethod(loginCode: boolean) {
    setSentTo("");
    setCode("");
    setError("");
    setCodeLogin(loginCode);
    setVisible(false);
  }
  const [cooldowns, setCooldowns] = useState(
    new Map<string, { until: number; network: boolean }>(),
  );
  const pause =
    mode === "login" && !codeLogin && !directRider
      ? cooldowns.get(accountKey(email))
      : null;
  const remaining = Math.max(
    0,
    Math.ceil(((pause?.until ?? 0) - Date.now()) / 1000),
  );
  useEffect(() => {
    if (!cooldowns.size) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setCooldowns(
        (current) =>
          new Map([...current].filter(([, entry]) => entry.until > now)),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldowns.size]);
  const invalidField =
    error === "Enter your first name."
      ? "first"
      : error === "Enter your last name."
        ? "last"
        : error === "Enter a valid phone number for the selected country."
          ? "phone"
          : /^Enter (a valid email address|your email address or phone number)/.test(
                error,
              )
            ? "email"
            : /^(Enter your password|Use a password between)/.test(error)
              ? "password"
              : null;
  useEffect(() => {
    if (!invalidField || busy) return;
    const field = {
      first: firstField,
      last: lastField,
      phone: phoneField,
      email: emailField,
      password: passwordField,
    }[invalidField];
    field.current?.focus();
  }, [invalidField, busy]);
  const feedback = (field: string) =>
    invalidField === field ? <AuthFeedback error message={error} /> : null;
  function requestSubmit() {
    if (form.current?.requestSubmit) form.current.requestSubmit();
    else void submit();
  }
  const title = verifying
    ? "Check your email"
    : {
        login: directRider
          ? "Rider sign in"
          : codeLogin
            ? "Sign in by code"
            : "Welcome back",
        register: "Join Cake City",
        forgot: "Forgot your password?",
        reset: "A fresh start.",
      }[mode];
  useEffect(() => {
    if (mode !== "login" || auth.restoring || auth.customer) return;
    let active = true;
    void import("@/features/logistics/odoo-rider-api")
      .then(async (rider) => {
        if (rider.odooRiderEnabled && (await rider.riderSession()) && active)
          router.replace("/odoo-rider");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [mode, auth.restoring, auth.customer?.id]);
  useEffect(() => {
    if (
      !navigation?.key ||
      busy ||
      auth.restoring ||
      !auth.customer ||
      !["login", "register"].includes(mode)
    )
      return;
    if (routed.current === auth.customer.id) return;
    routed.current = auth.customer.id;
    router.replace(
      auth.customer.role === "customer"
        ? destination || takeCustomerRoute() || "/home"
        : accountDestination(auth.customer.role),
    );
  }, [
    navigation?.key,
    busy,
    mode,
    auth.restoring,
    auth.customer?.id,
    auth.customer?.role,
  ]);
  async function submit(resend = false) {
    if (submitting.current || auth.restoring || remaining > 0 || success)
      return;
    const loginKey = directRider
      ? draft.current.email.trim()
      : accountKey(draft.current.email);
    const password = draft.current.password;
    submitting.current = true;
    setError("");
    setBusy(true);
    try {
      const contactNumber =
        mode === "register" ? signupPhone(phone, country) : null;
      if (mode === "register") {
        if (!name.trim()) throw new Error("Enter your first name.");
        if (!last.trim()) throw new Error("Enter your last name.");
        if (!contactNumber)
          throw new Error(
            "Enter a valid phone number for the selected country.",
          );
      }
      if (byCode && (!verifying || resend)) {
        if (validContactPhone(loginKey))
          throw new Error(
            "SMS codes aren’t available yet. Use your email address.",
          );
        if (!z.email().safeParse(loginKey).success)
          throw new Error("Enter a valid email address.");
      }
      if (
        (mode === "register" || mode === "forgot") &&
        !z.email().safeParse(loginKey).success
      )
        throw new Error("Enter a valid email address.");
      if (
        ["register", "reset"].includes(mode) &&
        (password.length < 8 || password.length > 128)
      )
        throw new Error("Use a password between 8 and 128 characters.");
      if (mode === "login" && !codeLogin) {
        if (!loginKey)
          throw new Error("Enter your email address or phone number.");
        if (!password) throw new Error("Enter your password.");
        Keyboard.dismiss();
        const rider = await import("@/features/logistics/odoo-rider-api");
        const result = await unifiedLogin(loginKey, password, {
          customer: auth.login,
          rider: rider.signInRider,
          ridersEnabled: rider.odooRiderEnabled,
          exactRiderLogin: directRider,
        });
        if (!manualSignIn && result !== "rider")
          void finishPasswordEntry(loginKey, password);
        if (result === "rider") {
          router.replace("/odoo-rider");
        }
        // The account effect routes once the authenticated role is available.
      }
      if (mode === "register" && contactNumber) {
        Keyboard.dismiss();
        await auth.register({
          email: loginKey,
          password,
          first_name: name.trim(),
          last_name: last.trim(),
          phone: contactNumber,
        });
        if (!localAccess) void finishPasswordEntry(loginKey, password);
        return;
      }
      if (byCode) {
        if (!verifying || resend) {
          const result = await authApi.requestAccessCode(loginKey, "login");
          setSentTo(loginKey);
          setCode("");
          setResendAt(Date.now() + result.resend_after * 1000);
          return;
        }
        if (!/^\d{6}$/.test(code))
          throw new Error("Enter the six-digit code from your email.");
        await auth.loginWithCode(sentTo, code);
        return;
      }
      if (mode === "forgot") {
        Keyboard.dismiss();
        await authApi.forgotPassword(loginKey);
        setNeedsHelp(false);
        setSuccess(
          "If this email matches an account, open the link or paste the code from your email within 30 minutes. Check your spam folder too.",
        );
      }
      if (mode === "reset") {
        const code = resetCode
          .trim()
          .replace(/^cakecity:\/\/reset-password\?token=/, "");
        if (!/^[A-Za-z0-9_-]{32,200}$/.test(code))
          throw new Error("Paste the reset code or link from your email.");
        await authApi.resetPassword(code, password);
        if (auth.customer) await auth.logout();
        void finishPasswordEntry("", password);
        draft.current.password = "";
        setPassword("");
        setResetCode("");
        setSuccess("Your password has been updated. You can sign in now.");
      }
    } catch (e) {
      if (mode === "forgot" && e instanceof ApiError && e.status === 503) {
        setNeedsHelp(true);
        setError(
          "Reset emails are unavailable. You can still use a password saved on this device or enter a reset code.",
        );
      } else if (
        mode === "reset" &&
        e instanceof ApiError &&
        e.status === 400
      ) {
        setPasteCode(true);
        setResetCode("");
        setError(
          "This link or code is invalid or expired. Use your latest email or request a new link.",
        );
      } else if (
        localAccess &&
        mode === "login" &&
        !byCode &&
        e instanceof ApiError &&
        e.status === 401
      ) {
        setError(
          "Check your email and password. You'll need an account registered in this version of Cake City.",
        );
      } else if (
        mode === "register" &&
        e instanceof ApiError &&
        e.code === "REQUEST_TIMEOUT"
      ) {
        setError(
          "We couldn’t confirm your account yet. Try signing in with the same email before creating it again.",
        );
      } else if (
        mode === "login" &&
        e instanceof ApiError &&
        [500, 502, 503, 504].includes(e.status ?? 0)
      ) {
        setError(serviceError);
      } else if (
        byCode &&
        e instanceof ApiError &&
        (e.status === 404 || e.status === 405 || e.status === 503)
      ) {
        setError(
          "Email verification is temporarily unavailable. Your details are still here. Please try again shortly.",
        );
      } else if (byCode && e instanceof ApiError && e.status === 429) {
        setResendAt(Date.now() + (e.retryAfterSeconds || 60) * 1000);
        setError("Please wait a moment before requesting another code.");
      } else if (
        mode === "login" &&
        e instanceof ApiError &&
        e.status === 429
      ) {
        const until = Date.now() + (e.retryAfterSeconds || 10) * 1000;
        setCooldowns((current) =>
          new Map(current).set(loginKey, {
            until,
            network: e.code === "LOGIN_NETWORK_BUSY",
          }),
        );
      } else if (e instanceof ApiError && e.status === 429) {
        setError("Please wait a moment and try again.");
      } else if (
        e instanceof ApiError &&
        e.status === 409 &&
        mode === "register"
      ) {
        setError("An account already exists for this email. Sign in instead.");
      } else {
        setError(e instanceof Error ? e.message : "Please try again.");
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <Screen
      backdrop={
        collage ? (
          <SignatureBackdrop mode={mode} artVersion={artVersion} />
        ) : undefined
      }
      header={
        <View
          style={{
            width: "100%",
            maxWidth: 480,
            alignSelf: "center",
            paddingHorizontal: 20,
            paddingTop: collage ? (height < 700 ? 8 : 20) : 8,
            flexShrink: 0,
            paddingBottom: 4,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              paddingHorizontal: 12,
              paddingVertical: 5,
              flexShrink: 0,
            }}
          >
            <BrandLogo
              width={logoWidth}
              style={{
                height: Math.ceil((logoWidth * 353) / 487),
                flexShrink: 0,
              }}
              source={authArtwork(
                require("../../../assets/cake-city-logo.png"),
              )}
            />
          </View>
        </View>
      }
      contentStyle={{ paddingTop: collage ? 19 : 6, paddingBottom: 32 }}
    >
      <View
        style={{ maxWidth: 480, width: "100%", alignSelf: "center", gap: 12 }}
      >
        <LinearGradient
          colors={["#581037", "#980854", "#CB126E"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 23,
            overflow: "hidden",
            paddingLeft: 18,
            paddingRight: 6,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          <View style={{ flex: 1, minWidth: 0, gap: 5, paddingVertical: 18 }}>
            <Text
              accessibilityRole="header"
              style={{
                color: "#FFFFFF",
                fontSize: width < 370 ? 21 : 25,
                lineHeight: 29,
                fontWeight: "800",
                letterSpacing: -0.5,
              }}
            >
              {title}
            </Text>
            <Text style={{ color: "#FFE8F3", fontSize: 13, lineHeight: 18 }}>
              {verifying
                ? "Your code expires in 10 minutes."
                : mode === "register"
                  ? "Save your designs and earn Club rewards."
                  : mode === "forgot"
                    ? "Reset your password or use a saved login."
                    : mode === "reset"
                      ? "Choose a new password."
                      : directRider
                        ? "Use the exact login and password assigned by dispatch."
                        : codeLogin
                          ? "Use your account email for a one-time code."
                          : "Your cakes, orders and rewards await."}
            </Text>
          </View>
          <View
            pointerEvents="none"
            style={{ alignSelf: "flex-end", marginBottom: -4, paddingTop: 6 }}
          >
            <SimbaPortrait size={width < 370 ? 86 : 108} />
            <View
              style={{ position: "absolute", bottom: 5, alignSelf: "center" }}
            >
              <SimbaPaws size={width < 370 ? 84 : 104} />
            </View>
          </View>
        </LinearGradient>
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: width < 370 ? 13 : 16,
            gap: 14,
            borderWidth: 1,
            borderColor: colors.border,
            shadowColor: "#702448",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.07,
            shadowRadius: 22,
            elevation: 2,
          }}
        >
          {!verifying && (mode === "login" || mode === "register") ? (
            <CompactTabs
              label="Account access"
              vivid
              value={mode}
              disabled={busy}
              items={[
                { id: "login", label: "Sign in" },
                { id: "register", label: "Sign up" },
              ]}
              onChange={(value) => {
                if (value !== mode)
                  router.replace(value === "login" ? "/sign-in" : "/register");
              }}
            />
          ) : null}
          <CredentialForm formRef={form} onSubmit={() => void submit()}>
            {!verifying && mode === "register" ? (
              <>
                <View style={ui.row}>
                  <View style={{ flex: 1 }}>
                    <Input
                      ref={firstField}
                      label="First name"
                      value={name}
                      onChangeText={(value) => {
                        setName(value);
                        setError("");
                      }}
                      editable={!busy}
                      autoCapitalize="words"
                      autoCorrect={false}
                      returnKeyType="next"
                      onSubmitEditing={() => lastField.current?.focus()}
                      autoComplete="given-name"
                      maxLength={80}
                    />
                    {feedback("first")}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input
                      label="Last name"
                      value={last}
                      ref={lastField}
                      onChangeText={(value) => {
                        setLast(value);
                        setError("");
                      }}
                      editable={!busy}
                      autoCapitalize="words"
                      autoCorrect={false}
                      returnKeyType="next"
                      onSubmitEditing={() => phoneField.current?.focus()}
                      autoComplete="family-name"
                      maxLength={80}
                    />
                    {feedback("last")}
                  </View>
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-end",
                    gap: 8,
                  }}
                >
                  <SignupCountryPicker
                    country={country}
                    onChange={(next) => {
                      setError("");
                      setCountry(next);
                    }}
                    disabled={busy}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Input
                      label="Phone number"
                      ref={phoneField}
                      leading={
                        <Ionicons
                          name="call-outline"
                          size={18}
                          color={colors.muted}
                        />
                      }
                      placeholder={
                        country === "KE" ? "712 345 678" : "Mobile number"
                      }
                      value={phone}
                      onChangeText={(raw) => {
                        setError("");
                        const next = splitSignupPhone(raw, country);
                        setPhone(next.phone);
                        setCountry(next.country);
                      }}
                      editable={!busy}
                      returnKeyType="next"
                      onSubmitEditing={() => emailField.current?.focus()}
                      keyboardType="phone-pad"
                      autoComplete="tel"
                      importantForAutofill="yes"
                      textContentType="telephoneNumber"
                      maxLength={40}
                    />
                    {feedback("phone")}
                  </View>
                </View>
              </>
            ) : null}
            {!verifying && mode !== "reset" && !success ? (
              <>
                <Input
                  label={
                    mode === "login" && !codeLogin
                      ? directRider
                        ? "CCOS login"
                        : "Email or phone number"
                      : "Email address"
                  }
                  ref={emailField}
                  value={email}
                  nativeID={mode === "forgot" ? "email" : "username"}
                  onChangeText={(value) => {
                    if (!submitting.current) {
                      draft.current.email = value;
                      setEmail(value);
                      setError("");
                    }
                  }}
                  autoCapitalize="none"
                  keyboardType={
                    directRider || (Platform.OS === "web" && mode === "login")
                      ? "default"
                      : "email-address"
                  }
                  autoComplete={
                    manualSignIn
                      ? "off"
                      : mode === "forgot"
                        ? "email"
                        : mode === "register" && Platform.OS === "android"
                          ? "username-new"
                          : "username"
                  }
                  textContentType={
                    manualSignIn
                      ? "none"
                      : mode === "forgot"
                        ? "emailAddress"
                        : "username"
                  }
                  returnKeyType={
                    mode === "forgot" || codeLogin ? "send" : "next"
                  }
                  onSubmitEditing={() =>
                    mode === "forgot" || codeLogin
                      ? requestSubmit()
                      : passwordField.current?.focus()
                  }
                  autoCorrect={false}
                  editable={!busy || Platform.OS === "android"}
                  importantForAutofill={manualSignIn ? "no" : "yes"}
                  maxLength={320}
                />
                {feedback("email")}
              </>
            ) : null}
            {mode === "reset" && pasteCode && !success ? (
              <Input
                label="Reset code or link"
                value={resetCode}
                onChangeText={(value) => {
                  setResetCode(value);
                  setError("");
                }}
                autoCorrect={false}
                autoCapitalize="none"
                autoComplete="off"
                importantForAutofill="no"
                maxLength={240}
                editable={!busy}
              />
            ) : null}
            {verifying ? (
              <View style={{ gap: 12 }}>
                <Text
                  style={{ color: colors.cocoa, fontSize: 14, lineHeight: 20 }}
                >
                  If this email belongs to a customer account, check{" "}
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>
                    {sentTo}
                  </Text>
                </Text>
                <Input
                  autoFocus
                  label="Verification code"
                  accessibilityLabel="Six-digit verification code"
                  value={code}
                  onChangeText={(value) => {
                    setCode(value.replace(/[^0-9]/g, "").slice(0, 6));
                    setError("");
                  }}
                  placeholder="000000"
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  importantForAutofill="yes"
                  autoCorrect={false}
                  editable={!busy}
                  returnKeyType="done"
                  onSubmitEditing={requestSubmit}
                  style={{
                    fontSize: 21,
                    fontWeight: "700",
                    letterSpacing: 6,
                    textAlign: "center",
                    fontVariant: ["tabular-nums"],
                  }}
                />
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => changeMethod(codeLogin)}
                    style={{ minHeight: 44, justifyContent: "center" }}
                  >
                    <Text
                      style={{
                        color: colors.brandStrong,
                        fontWeight: "600",
                        fontSize: 13,
                      }}
                    >
                      Change email
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy || resendSeconds > 0}
                    onPress={() => void submit(true)}
                    style={{ minHeight: 44, justifyContent: "center" }}
                  >
                    <Text
                      style={{
                        color: resendSeconds
                          ? colors.muted
                          : colors.brandStrong,
                        fontWeight: "600",
                        fontSize: 13,
                      }}
                    >
                      {resendSeconds
                        ? `Resend in ${resendSeconds}s`
                        : "Resend code"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
            {!verifying &&
            !byCode &&
            mode !== "forgot" &&
            !(mode === "reset" && success) ? (
              <>
                <View style={{ position: "relative" }}>
                  <Input
                    ref={passwordField}
                    nativeID={mode === "login" ? "password" : "new-password"}
                    label="Password"
                    value={passwordText}
                    onChangeText={(value) => {
                      if (!submitting.current) {
                        draft.current.password = value;
                        setPassword(value);
                        setError("");
                      }
                    }}
                    secureTextEntry={!visible}
                    textContentType={
                      manualSignIn
                        ? "none"
                        : mode === "login"
                          ? "password"
                          : "newPassword"
                    }
                    importantForAutofill={manualSignIn ? "no" : "yes"}
                    passwordRules={
                      Platform.OS === "ios" && mode !== "login"
                        ? "minlength: 8; maxlength: 128;"
                        : undefined
                    }
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete={
                      manualSignIn
                        ? "off"
                        : mode === "login"
                          ? "current-password"
                          : "new-password"
                    }
                    style={{ paddingRight: 54 }}
                    returnKeyType="go"
                    editable={!busy || Platform.OS === "android"}
                    maxLength={128}
                    onSubmitEditing={(event) => {
                      if (submitting.current) return;
                      const finalText = event?.nativeEvent?.text;
                      if (typeof finalText === "string") {
                        draft.current.password = finalText;
                        setPassword(finalText);
                      }
                      requestSubmit();
                    }}
                    hint={
                      mode === "register" ? "At least 8 characters." : undefined
                    }
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      visible ? "Hide password" : "Show password"
                    }
                    onPress={() => setVisible((v) => !v)}
                    style={{
                      position: "absolute",
                      right: 4,
                      top: 22,
                      width: searchHeight,
                      height: searchHeight,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons
                      name={visible ? "eye-off-outline" : "eye-outline"}
                      size={22}
                      color={colors.muted}
                    />
                  </Pressable>
                </View>
              </>
            ) : null}
            {feedback("password")}
            {auth.restoreWaiting ? (
              <View style={{ gap: 8 }}>
                <Notice
                  message="We couldn’t check your saved session. Check your connection and retry."
                  error
                />
                <Button
                  label="Retry connection"
                  variant="outline"
                  onPress={auth.retryRestore}
                />
              </View>
            ) : remaining > 0 ? (
              <Text
                style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}
              >
                {localAccess
                  ? "Please wait for the countdown before signing in again."
                  : pause?.network
                    ? "Sign-in is busy right now. You can also use an email code."
                    : "Password sign-in is paused briefly. You can also use an email code."}
              </Text>
            ) : error && !invalidField ? (
              <AuthFeedback error message={error} />
            ) : null}
            {success ? (
              <AuthFeedback message={success} />
            ) : (
              <Button
                loading={busy}
                disabled={busy || auth.restoring || remaining > 0}
                label={
                  {
                    login: remaining
                      ? `Try again in ${remaining}s`
                      : codeLogin
                        ? verifying
                          ? "Verify and sign in"
                          : "Send email code"
                        : directRider
                          ? "Sign in to deliveries"
                          : "Sign in",
                    register: "Create account",
                    forgot: needsHelp ? "Try email again" : "Send reset link",
                    reset: "Update password",
                  }[mode]
                }
                onPress={requestSubmit}
              />
            )}
            {mode === "forgot" ? (
              <Button
                disabled={busy}
                label="Enter reset code"
                variant="outline"
                onPress={() => router.replace("/reset-password")}
              />
            ) : null}
            {mode === "forgot" && !success && Platform.OS !== "web" ? (
              <View
                style={{
                  paddingTop: 12,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                  gap: 4,
                }}
              >
                <Text
                  style={{ color: colors.ink, fontWeight: "700", fontSize: 14 }}
                >
                  Saved your password?
                </Text>
                <Text
                  style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}
                >
                  {Platform.OS === "ios"
                    ? "Open Passwords on your iPhone and search for Cake City or your email. Copy the saved password and return to sign in."
                    : "Open Password Manager in Android Settings and search for Cake City or your email. Copy the saved password and return to sign in."}
                </Text>
                <Button
                  variant="ghost"
                  label="Return to sign in"
                  disabled={busy}
                  onPress={() => router.replace("/sign-in")}
                />
              </View>
            ) : null}
            {mode === "reset" && !success ? (
              <Button
                label="Request a new link"
                variant="ghost"
                onPress={() => router.replace("/forgot-password")}
              />
            ) : null}
            {success ? (
              <Button
                label="Back to sign in"
                onPress={() => router.replace("/sign-in")}
              />
            ) : null}
            {mode === "login" && !byCode && !success && (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  if (submitting.current) return;
                  draft.current = { email: "", password: "" };
                  setEmail("");
                  setPassword("");
                  setRiderMode(!directRider);
                  changeMethod(false);
                }}
                style={{
                  minHeight: 44,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                }}
              >
                <Ionicons
                  name={directRider ? "person-outline" : "bicycle-outline"}
                  size={18}
                  color={colors.brandStrong}
                />
                <Text
                  style={{
                    color: colors.brandStrong,
                    fontWeight: "700",
                    fontSize: 13,
                  }}
                >
                  {directRider ? "Back to customer sign in" : "Rider sign in"}
                </Text>
              </Pressable>
            )}
            {mode === "login" && localAccess && !directRider ? (
              <Button
                label="Enter reset code"
                disabled={busy}
                variant="ghost"
                onPress={() => router.push("/reset-password")}
              />
            ) : null}
            {mode === "login" && !localAccess && !directRider ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 4,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => changeMethod(!codeLogin)}
                  style={{ minHeight: 44, justifyContent: "center" }}
                >
                  <Text
                    style={{
                      color: colors.brandStrong,
                      fontWeight: "700",
                      fontSize: 12,
                    }}
                  >
                    {codeLogin ? "Use password" : "Use email code"}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => router.push("/forgot-password")}
                  style={{ minHeight: 44, justifyContent: "center" }}
                >
                  <Text
                    style={{
                      color: colors.brandStrong,
                      fontSize: 12,
                      fontWeight: "700",
                    }}
                  >
                    Forgot password?
                  </Text>
                </Pressable>
              </View>
            ) : null}
            {mode === "register" ? (
              <Text style={[ui.body, { fontSize: 12 }]}>
                By creating an account, you agree to Cake City’s{" "}
                <Link href="/legal" style={{ color: colors.brandStrong }}>
                  terms and privacy policy
                </Link>
                .
              </Text>
            ) : null}
          </CredentialForm>
        </View>
      </View>
    </Screen>
  );
}
