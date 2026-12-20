import { useEffect, useRef, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { z } from "zod";
import { useAuth } from "@/auth/AuthProvider";
import { authApi, type Customer } from "@/auth/api";
import { profileInputSchema } from "@/auth/profile";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { tokens } from "@/theme/tokens";

export function ProfileDetailsForm({ customer }: { customer: Customer }) {
  const { updateProfile } = useAuth();
  const { colors } = useTheme();
  const [first, setFirst] = useState(customer.first_name);
  const [last, setLast] = useState(customer.last_name);
  const [phone, setPhone] = useState(customer.phone ?? "");
  const { width, fontScale } = useWindowDimensions();
  const [email, setEmail] = useState(customer.email);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState("");
  const normalized = email.trim().toLowerCase();
  const changingEmail = normalized !== customer.email.toLowerCase();
  const confirming = changingEmail && !!sentTo && normalized === sentTo;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const mounted = useRef(true);
  const saving = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const dirty =
    changingEmail ||
    first !== customer.first_name ||
    last !== customer.last_name ||
    phone !== (customer.phone ?? "");
  const change = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setError("");
    setSaved(false);
  };
  const reset = () => {
    setFirst(customer.first_name);
    setLast(customer.last_name);
    setPhone(customer.phone ?? "");
    setEmail(customer.email);
    setPassword("");
    setSentTo("");
    setCode("");
    setError("");
    setSaved(false);
  };
  async function save() {
    if (saving.current) return;
    const parsed = profileInputSchema.safeParse({
      first_name: first,
      last_name: last,
      phone,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    if (changingEmail && !z.string().email().safeParse(normalized).success) {
      setError("Enter a valid email address.");
      return;
    }
    if (changingEmail && !confirming && !password) {
      setError("Enter your current password to change your sign-in email.");
      return;
    }
    if (confirming && !/^[0-9]{6}$/.test(code)) {
      setError("Enter the six digits we sent to your new email.");
      return;
    }
    saving.current = true;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      if (changingEmail && !confirming) {
        await authApi.requestEmailCode(normalized, password);
        if (mounted.current) {
          setPassword("");
          setSentTo(normalized);
          setCode("");
        }
        return;
      }
      await updateProfile(
        confirming
          ? { ...parsed.data, email_change: { email: normalized, code } }
          : parsed.data,
      );
      if (mounted.current) {
        setFirst(parsed.data.first_name);
        setLast(parsed.data.last_name);
        setPhone(parsed.data.phone ?? "");
        setEmail(normalized);
        setSentTo("");
        setCode("");
        setPassword("");
        setSaved(true);
      }
    } catch (reason) {
      if (mounted.current)
        setError(
          reason instanceof Error
            ? reason.message
            : "Your details could not be saved. Please try again.",
        );
    } finally {
      saving.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <View testID="profile-details-form" style={{ gap: 12 }}>
      <View
        style={{
          flexDirection: width / fontScale < 360 ? "column" : "row",
          gap: 12,
        }}
      >
        <View
          style={{
            flexGrow: 1,
            flexBasis: width / fontScale < 360 ? "auto" : 0,
            minWidth: 0,
          }}
        >
          <Input
            label="First name"
            value={first}
            onChangeText={change(setFirst)}
            editable={!busy}
            autoComplete="given-name"
            textContentType="givenName"
            maxLength={80}
          />
        </View>
        <View
          style={{
            flexGrow: 1,
            flexBasis: width / fontScale < 360 ? "auto" : 0,
            minWidth: 0,
          }}
        >
          <Input
            label="Last name"
            value={last}
            onChangeText={change(setLast)}
            editable={!busy}
            autoComplete="family-name"
            textContentType="familyName"
            maxLength={80}
          />
        </View>
      </View>
      <Input
        label="Phone (optional)"
        value={phone}
        onChangeText={change(setPhone)}
        editable={!busy}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={40}
      />
      <Input
        label="Sign-in email"
        value={email}
        editable={!busy}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        maxLength={320}
        onChangeText={change((value) => {
          setEmail(value);
          setSentTo("");
          setCode("");
          setPassword("");
        })}
      />
      {changingEmail &&
        (confirming ? (
          <View style={{ gap: 6 }}>
            <Input
              label="Verification code"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              value={code}
              editable={!busy}
              onChangeText={change((value) =>
                setCode(value.replace(/\D/g, "")),
              )}
              hint={`Sent to ${sentTo}. Valid for 10 minutes.`}
            />
            <Button
              label="Request another code"
              variant="outline"
              size="sm"
              disabled={busy}
              onPress={() => {
                setSentTo("");
                setCode("");
                setError("");
              }}
            />
          </View>
        ) : (
          <Input
            label="Current password"
            value={password}
            onChangeText={change(setPassword)}
            secureTextEntry
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            maxLength={128}
            hint="We’ll send a code to the new address. Your login stays the same until you confirm."
          />
        ))}
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ color: colors.error, lineHeight: 21 }}
        >
          {error}
        </Text>
      ) : null}
      {saved ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: colors.success, lineHeight: 21 }}
        >
          Your details have been saved.
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: tokens.space.md }}>
        <Button
          label="Reset"
          variant="outline"
          disabled={busy || !dirty}
          onPress={reset}
          style={{ flex: 1 }}
        />
        <Button
          label={
            confirming
              ? "Confirm & save"
              : changingEmail
                ? "Send code"
                : "Save details"
          }
          loading={busy}
          disabled={!dirty}
          onPress={() => void save()}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}
