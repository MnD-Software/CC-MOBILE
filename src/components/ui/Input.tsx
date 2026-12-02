import { forwardRef, useState } from "react";
import {
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
} from "react-native";
import { Text, brandFontFamily } from "@/components/ui/Typography";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { GlossSheen } from "./GlossSheen";

type Props = TextInputProps & {
  label?: string;
  error?: string;
  hint?: string;
};

export const Input = forwardRef<TextInputInstance, Props>(function Input(
  {
    label,
    error,
    hint,
    style,
    multiline,
    onFocus,
    onBlur,
    accessibilityLabel,
    accessibilityHint,
    placeholderTextColor,
    selectionColor = tokens.color.brand,
    ...rest
  },
  ref,
) {
  const styles = useThemedStyles(baseStyles);
  const { colors, isDark } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.field, { backgroundColor: colors.surface }]}>
        <GlossSheen surface strength={focused ? 0.95 : 0.7} />
        <TextInput
          {...rest}
          ref={ref}
          multiline={multiline}
          accessibilityLabel={
            accessibilityLabel ?? label ?? rest.placeholder ?? "Text input"
          }
          accessibilityHint={accessibilityHint ?? error ?? hint}
          placeholderTextColor={placeholderTextColor ?? colors.muted}
          keyboardAppearance={isDark ? "dark" : "light"}
          selectionColor={selectionColor}
          underlineColorAndroid="transparent"
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            { fontFamily: brandFontFamily },
            styles.input,
            multiline && styles.inputMultiline,
            focused && !error && styles.inputFocused,
            error ? styles.inputError : null,
            rest.editable === false && styles.inputDisabled,
            style,
          ]}
        />
      </View>
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const baseStyles = StyleSheet.create({
  wrapper: { width: "100%", minWidth: 0, gap: 6 },
  field: { borderRadius: 16, overflow: "hidden", ...tokens.shadow.subtle },
  label: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "700",
    color: tokens.color.ink,
  },
  input: {
    width: "100%",
    minWidth: 0,
    minHeight: 52,
    borderWidth: 1,
    borderColor: tokens.color.border,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    lineHeight: 20,
    color: tokens.color.ink,
    backgroundColor: "transparent",
  },
  inputMultiline: {
    minHeight: 124,
    paddingTop: 16,
    paddingBottom: 16,
    textAlignVertical: "top",
  },
  inputFocused: {
    borderColor: tokens.color.brand,
    borderWidth: 2,
    paddingHorizontal: 15,
  },
  inputError: {
    borderColor: tokens.color.error,
    borderWidth: 2,
    paddingHorizontal: 15,
  },
  inputDisabled: {
    backgroundColor: tokens.color.background,
    color: tokens.color.muted,
  },
  hint: { fontSize: 12, lineHeight: 16, color: tokens.color.muted },
  error: {
    fontSize: 12,
    lineHeight: 16,
    color: tokens.color.error,
    fontWeight: "700",
  },
});
