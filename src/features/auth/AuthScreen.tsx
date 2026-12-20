import { CompactTabs } from "@/components/ui/CompactTabs";
import { searchHeight } from "@/components/ui/search-styles";
import { unifiedLogin } from "@/auth/unified-login";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BrandLogo } from "@/components/BrandLogo";
import { Disclosure } from "@/components/ui/Disclosure";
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
  Platform,
  Pressable,
  View,
  type TextInputInstance,
} from "react-native";
import { finishPasswordEntry } from "./password-manager";
import { Text } from "@/components/ui/Typography";
import { z } from "zod";
import { ApiError } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Screen, Notice, ui as baseUi } from "@/components/ui/Commerce";
import { useAuth } from "@/auth/AuthProvider";
import { authApi } from "@/auth/api";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";

function CredentialForm({
  children,
  formRef,
  onSubmit,
}: {
  children: React.ReactNode;
  formRef: React.Ref<HTMLFormElement>;
  onSubmit: () => void;
}) {
  const fields = <View style={{ gap: 16 }}>{children}</View>;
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
  const auth = useAuth();
  const navigation = useRootNavigationState();
  const submitting = useRef(false);
  const passwordField = useRef<TextInputInstance>(null);
  const form = useRef<HTMLFormElement>(null);
  const routed = useRef<string | null>(null);
  const params = useLocalSearchParams<{ token?: string }>();
  const [resetCode, setResetCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [last, setLast] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [visible, setVisible] = useState(false);
  const [cooldowns, setCooldowns] = useState(new Map<string, number>());
  const loginKey = email.trim().toLowerCase();
  const remaining =
    mode === "login"
      ? Math.max(
          0,
          Math.ceil(((cooldowns.get(loginKey) ?? 0) - Date.now()) / 1000),
        )
      : 0;
  useEffect(() => {
    if (!cooldowns.size) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setCooldowns(
        (current) => new Map([...current].filter(([, until]) => until > now)),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldowns.size]);
  function requestSubmit() {
    if (form.current?.requestSubmit) form.current.requestSubmit();
    else void submit();
  }
  const title = {
    login: "Welcome back.",
    register: "Join the sweet life.",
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
  async function submit() {
    if (submitting.current || auth.restoring || remaining > 0) return;
    submitting.current = true;
    setError("");
    setBusy(true);
    try {
      if (
        mode !== "reset" &&
        mode !== "login" &&
        !z.email().safeParse(email.trim()).success
      )
        throw new Error("Enter a valid email address.");
      if (
        ["register", "reset"].includes(mode) &&
        (password.length < 8 || password.length > 128)
      )
        throw new Error("Use a password between 8 and 128 characters.");
      if (mode === "login") {
        if (!password) throw new Error("Enter your password.");
        const rider = await import("@/features/logistics/odoo-rider-api");
        const result = await unifiedLogin(email, password, {
          customer: auth.login,
          rider: rider.signInRider,
          ridersEnabled: rider.odooRiderEnabled,
        });
        await finishPasswordEntry(email, password);
        if (result === "rider") {
          router.replace("/odoo-rider");
        }
        // The account effect routes once the authenticated role is available.
      }
      if (mode === "register") {
        if (!name.trim()) throw new Error("Enter your first name.");
        if (!last.trim()) throw new Error("Enter your last name.");
        if (
          phone.trim() &&
          !/^(?:\+?254|0)[17]\d{8}$/.test(phone.replace(/\s/g, ""))
        )
          throw new Error("Enter a valid Kenyan phone number.");
        await auth.register({
          email: email.trim().toLowerCase(),
          password,
          first_name: name.trim(),
          last_name: last.trim(),
          phone: phone.trim() || undefined,
        });
        await finishPasswordEntry(email.trim().toLowerCase(), password);
        // One account effect owns navigation for both sign-in and sign-up.
      }
      if (mode === "forgot") {
        await authApi.forgotPassword(email.trim().toLowerCase());
        setSuccess(
          "If an account matches this email, a reset link is on its way.",
        );
      }
      if (mode === "reset") {
        const code = (params.token || resetCode)
          .trim()
          .replace(/^cakecity:\/\/reset-password\?token=/, "");
        if (!/^[A-Za-z0-9_-]{32,200}$/.test(code))
          throw new Error("Paste the reset code or link from your email.");
        await authApi.resetPassword(code, password);
        await finishPasswordEntry("", password);
        setPassword("");
        setResetCode("");
        setSuccess("Your password has been updated. You can sign in now.");
      }
    } catch (e) {
      if (
        mode === "login" &&
        e instanceof ApiError &&
        e.status === 429 &&
        e.retryAfterSeconds
      ) {
        const until = Date.now() + e.retryAfterSeconds * 1000;
        setCooldowns((current) => new Map(current).set(loginKey, until));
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
      header={
        <View
          style={{
            width: "100%",
            maxWidth: 480,
            alignSelf: "center",
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 6,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <BrandLogo width={102} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="heart" size={13} color={colors.brandStrong} />
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              Made for your moments
            </Text>
          </View>
        </View>
      }
      contentStyle={{ paddingTop: 12 }}
    >
      <View
        style={{ maxWidth: 480, width: "100%", alignSelf: "center", gap: 18 }}
      >
        <LinearGradient
          colors={["#321328", "#780746", "#BC086A"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 28,
            minHeight: 174,
            overflow: "hidden",
            padding: 22,
            justifyContent: "center",
          }}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              width: 190,
              height: 190,
              borderRadius: 95,
              right: -25,
              top: -45,
              backgroundColor: "rgba(255,255,255,0.08)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.12)",
            }}
          />
          <Image
            source={require("../../../assets/cake-city-celebration-hero.webp")}
            contentFit="contain"
            accessibilityIgnoresInvertColors
            accessible={false}
            style={{
              position: "absolute",
              right: -12,
              bottom: -42,
              width: "48%",
              height: 230,
            }}
          />
          <View style={{ width: "62%", gap: 10 }}>
            <Text
              style={{
                color: "#FFCAE4",
                fontSize: 9,
                fontWeight: "800",
                letterSpacing: 1.8,
              }}
            >
              A LITTLE MORE JOY
            </Text>
            <Text
              style={{
                color: "#FFFFFF",
                fontSize: 28,
                lineHeight: 32,
                fontWeight: "800",
                letterSpacing: -0.7,
              }}
            >
              Life tastes{"\n"}better together.
            </Text>
            <Text style={{ color: "#FFE1EF", fontSize: 12, lineHeight: 18 }}>
              Beautiful cakes. Sweet rewards.
            </Text>
          </View>
        </LinearGradient>
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 28,
            padding: 20,
            gap: 20,
            borderWidth: 1,
            borderColor: colors.border,
            shadowColor: "#702448",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.07,
            shadowRadius: 22,
            elevation: 2,
          }}
        >
          {mode === "login" || mode === "register" ? (
            <CompactTabs
              label="Account access"
              value={mode}
              disabled={busy}
              items={[
                { id: "login", label: "Sign in" },
                { id: "register", label: "Sign up" },
              ]}
              onChange={(value) =>
                router.replace(value === "login" ? "/sign-in" : "/register")
              }
            />
          ) : null}
          <View>
            <Text style={[ui.title, { fontSize: 28, lineHeight: 34 }]}>
              {title}
            </Text>
            <Text style={[ui.body, { marginTop: 6 }]}>
              {mode === "register"
                ? "A few details. A world of celebrations."
                : mode === "forgot"
                  ? "Enter your email and we'll send a reset link."
                  : mode === "reset"
                    ? "Choose a new password for your account."
                    : "Your next happy moment starts here."}
            </Text>
          </View>
          <CredentialForm formRef={form} onSubmit={() => void submit()}>
            {mode === "register" ? (
              <>
                <View style={ui.row}>
                  <View style={{ flex: 1 }}>
                    <Input
                      label="First name"
                      value={name}
                      onChangeText={setName}
                      autoComplete="given-name"
                      maxLength={80}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input
                      label="Last name"
                      value={last}
                      onChangeText={setLast}
                      autoComplete="family-name"
                      maxLength={80}
                    />
                  </View>
                </View>
                <Disclosure title="Add a phone number (optional)">
                  <Input
                    label="Phone (optional)"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    maxLength={40}
                  />
                </Disclosure>
              </>
            ) : null}
            {mode !== "reset" ? (
              <Input
                label={
                  mode === "login" ? "Email or phone number" : "Email address"
                }
                value={email}
                nativeID={mode === "forgot" ? "email" : "username"}
                onChangeText={(value) => {
                  if (!submitting.current) setEmail(value);
                }}
                autoCapitalize="none"
                keyboardType={
                  Platform.OS === "web" && mode === "login"
                    ? "default"
                    : "email-address"
                }
                autoComplete={
                  mode === "forgot"
                    ? "email"
                    : mode === "register" && Platform.OS === "android"
                      ? "username-new"
                      : "username"
                }
                textContentType={
                  mode === "forgot" ? "emailAddress" : "username"
                }
                returnKeyType={mode === "forgot" ? "send" : "next"}
                onSubmitEditing={() =>
                  mode === "forgot"
                    ? requestSubmit()
                    : passwordField.current?.focus()
                }
                autoCorrect={false}
                editable={!busy || Platform.OS === "android"}
                importantForAutofill="yes"
                maxLength={320}
              />
            ) : null}
            {mode === "reset" && !params.token && !success ? (
              <Input
                label="Reset code or link"
                value={resetCode}
                onChangeText={setResetCode}
                autoCorrect={false}
                autoCapitalize="none"
                autoComplete="off"
                importantForAutofill="no"
                maxLength={240}
                editable={!busy}
              />
            ) : null}
            {mode !== "forgot" && !(mode === "reset" && success) ? (
              <>
                <View style={{ position: "relative" }}>
                  <Input
                    ref={passwordField}
                    nativeID={mode === "login" ? "password" : "new-password"}
                    label="Password"
                    value={password}
                    onChangeText={(value) => {
                      if (!submitting.current) setPassword(value);
                    }}
                    secureTextEntry={!visible}
                    textContentType={
                      mode === "login" ? "password" : "newPassword"
                    }
                    importantForAutofill="yes"
                    passwordRules={
                      Platform.OS === "ios" && mode !== "login"
                        ? "minlength: 8; maxlength: 128;"
                        : undefined
                    }
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    style={{ paddingRight: 54 }}
                    returnKeyType="go"
                    editable={!busy || Platform.OS === "android"}
                    maxLength={128}
                    onSubmitEditing={requestSubmit}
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
            {remaining > 0 ? (
              <Notice
                error
                message={`Too many sign-in attempts. Try again in ${remaining}s.`}
              />
            ) : error ? (
              <Notice error message={error} />
            ) : null}
            {success ? (
              <Notice message={success} />
            ) : (
              <Button
                loading={busy}
                disabled={busy || auth.restoring || remaining > 0}
                label={
                  {
                    login: "Sign in",
                    register: "Create account",
                    forgot: "Send reset link",
                    reset: "Update password",
                  }[mode]
                }
                onPress={requestSubmit}
              />
            )}
            {mode === "forgot" ? (
              <Button
                label="Enter reset code"
                variant="outline"
                onPress={() => router.push("/reset-password")}
              />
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
            {mode === "login" ? (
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
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingBottom: 4,
          }}
        >
          <Ionicons name="lock-closed-outline" size={13} color={colors.muted} />
          <Text style={{ color: colors.muted, fontSize: 11 }}>
            Your celebrations, safely in your account.
          </Text>
        </View>
      </View>
    </Screen>
  );
}
