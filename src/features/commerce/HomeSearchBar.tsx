import { SearchIcon } from "@/components/ui/SearchIcon";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { tokens } from "@/theme/tokens";
import { useTheme } from "@/theme/ThemeProvider";
import { SearchPredictions } from "./SearchPredictions";

export function HomeSearchBar() {
  const { colors, isDark } = useTheme();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInputInstance>(null);
  const submit = (value = query) => {
    setFocused(false);
    router.navigate({
      pathname: "/(tabs)/search",
      params: {
        search: value.trim(),
        focus: "1",
        // Reapply Home's query even if the results tab was edited since this search.
        searchRequest: String(Date.now()),
      },
    });
  };

  return (
    <View
      style={[
        styles.surface,
        {
          backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
          borderColor: focused ? colors.brandStrong : colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        <SearchIcon size={32} />
        <TextInput
          ref={input}
          accessibilityLabel="Search cakes, flavours and themes"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) => {
            setQuery(value);
            setFocused(true);
          }}
          onFocus={() => setFocused(true)}
          onSubmitEditing={() => submit()}
          placeholder="Search cakes"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          style={[styles.input, { color: colors.ink }]}
          value={query}
        />
        {focused || query ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel search"
            onPress={() => {
              setQuery("");
              setFocused(false);
              input.current?.blur();
              Keyboard.dismiss();
            }}
            style={{
              paddingHorizontal: 8,
              minHeight: 44,
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                color: colors.brandStrong,
                fontSize: 12,
                fontWeight: "700",
              }}
            >
              Cancel
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityLabel="Search products"
          accessibilityRole="button"
          hitSlop={4}
          onPress={() => submit()}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.action,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Ionicons color="#FFFFFF" name="arrow-forward" size={20} />
        </Pressable>
      </View>
      <SearchPredictions query={query} active={focused} onSearch={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: tokens.color.border,
  },
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingLeft: 7,
    paddingRight: 4,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  button: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
