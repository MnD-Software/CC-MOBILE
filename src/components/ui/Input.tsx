import { forwardRef, useState } from "react";
import {
  Platform,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { tokens } from "@/theme/tokens";
import { searchStyles } from "./search-styles";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";

type Props = TextInputProps & {
  label?: string;
  error?: string;
  hint?: string;
  leading?: React.ReactNode;
};

export const Input = forwardRef<TextInputInstance, Props>(function Input(
  {
    label,
    error,
    hint,
    leading,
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
  const { colors, isDark, highContrast } = useTheme();
  const [focused, setFocused] = useState(false);
  const disabled = rest.editable === false;
  const radius = multiline ? 18 : searchStyles.frame.borderRadius;
  const edge = error
    ? colors.error
    : focused
      ? colors.brandStrong
      : colors.border;

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.field,
          {
            borderRadius: radius,
            borderColor: edge,
            backgroundColor: disabled
              ? colors.background
              : isDark
                ? "rgba(45,45,51,0.80)"
                : "rgba(255,255,255,0.92)",
            shadowColor: focused ? edge : "#231823",
            shadowOpacity: disabled
              ? 0
              : focused
                ? 0.13
                : isDark
                  ? 0.19
                  : 0.055,
            elevation: disabled ? 0 : focused ? 2 : 1,
          },
          Platform.OS === "ios" &&
            focused &&
            !disabled &&
            !highContrast && {
              borderWidth: 1,
              shadowOffset: { width: 0, height: 0 },
              shadowRadius: 6,
              shadowOpacity: isDark ? 0.28 : 0.19,
            },
        ]}
      >
        {leading ? (
          <View pointerEvents="none" accessible={false} style={styles.leading}>
            {leading}
          </View>
        ) : null}
        <TextInput
          disableFullscreenUI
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
            styles.input,
            leading ? { paddingLeft: 42 } : null,
            multiline && styles.inputMultiline,
            { borderRadius: radius },
            disabled && { color: colors.muted },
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
  wrapper: { width: "100%", minWidth: 0, gap: 5 },
  field: {
    ...searchStyles.frame,
    borderCurve: "continuous",
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
  },
  label: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "600",
    color: tokens.color.ink,
  },
  leading: {
    position: "absolute",
    left: 14,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  input: {
    width: "100%",
    ...searchStyles.field,
    paddingHorizontal: 15,
    fontSize: 16,
    lineHeight: 20,
    color: tokens.color.ink,
    backgroundColor: "transparent",
  },
  inputMultiline: {
    minHeight: 92,
    maxHeight: 180,
    paddingTop: 12,
    paddingBottom: 12,
    textAlignVertical: "top",
  },
  hint: { fontSize: 12, lineHeight: 16, color: tokens.color.muted },
  error: {
    fontSize: 12,
    lineHeight: 16,
    color: tokens.color.error,
    fontWeight: "700",
  },
});
