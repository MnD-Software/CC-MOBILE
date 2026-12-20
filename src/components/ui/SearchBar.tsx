import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { SearchIcon } from "@/components/ui/SearchIcon";
import { SearchSurface } from "./InteractionMotion";
import { searchHeight, searchStyles } from "./search-styles";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, TextInputProps } from "react-native";
import { tokens } from "@/theme/tokens";

type Props = TextInputProps & {
  onClear?: () => void;
};

export function SearchBar({
  onClear,
  value,
  style,
  onFocus,
  onBlur,
  accessibilityLabel,
  accessibilityHint,
  placeholderTextColor,
  ...rest
}: Props) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(baseStyles);
  const [focused, setFocused] = useState(false);
  const hasValue = typeof value === "string" && value.length > 0;

  return (
    <SearchSurface
      expanded={focused}
      style={[
        styles.container,
        { backgroundColor: isDark ? colors.surfaceRaised : colors.surface },
        focused && { borderColor: colors.brandStrong },
      ]}
    >
      <SearchIcon size={26} />
      <TextInput
        {...rest}
        accessibilityLabel={accessibilityLabel ?? rest.placeholder ?? "Search"}
        accessibilityHint={
          accessibilityHint ?? "Filters the current product list"
        }
        placeholderTextColor={placeholderTextColor ?? colors.muted}
        underlineColorAndroid="transparent"
        style={[styles.input, style]}
        value={value}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
      />
      {hasValue && onClear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          accessibilityHint="Clears the current search term"
          hitSlop={6}
          style={({ pressed }) => [
            styles.clear,
            pressed && styles.clearPressed,
          ]}
          onPress={onClear}
        >
          <Ionicons
            accessible={false}
            name="close"
            size={17}
            color={colors.muted}
          />
        </Pressable>
      ) : null}
    </SearchSurface>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    alignSelf: "stretch",
    minWidth: 0,
    ...searchStyles.frame,
    minHeight: searchHeight,
    backgroundColor: tokens.color.surface,
    borderColor: tokens.color.border,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  input: {
    ...searchStyles.field,
    flex: 1,
    color: tokens.color.ink,
  },
  clear: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: tokens.color.border,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  clearPressed: { opacity: 0.68, backgroundColor: tokens.color.brandLight },
});
