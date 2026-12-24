import { SearchIcon } from "@/components/ui/SearchIcon";
import { searchHeight, searchStyles } from "@/components/ui/search-styles";
import { SearchSurface } from "@/components/ui/InteractionMotion";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  Keyboard,
  Platform,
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
import { CakeSearchHint } from "./CakeSearchHint";
import type { StoreProduct } from "./contracts";

export function HomeSearchBar({
  products = [],
}: { products?: readonly StoreProduct[] } = {}) {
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
    <SearchSurface
      expanded={focused}
      style={[
        styles.surface,
        {
          backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
          borderColor: focused ? colors.brandStrong : colors.border,
        },
      ]}
    >
      <View style={styles.row}>
        <SearchIcon size={28} />
        <View style={{ flex: 1, minWidth: 0 }}>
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
            onBlur={() => {
              if (!query && Platform.OS !== "web") setFocused(false);
            }}
            onSubmitEditing={() => submit()}
            placeholder={focused ? "Search cakes" : ""}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            style={[styles.input, { color: colors.ink }]}
            value={query}
          />
          {!focused && !query ? <CakeSearchHint products={products} /> : null}
        </View>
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
              paddingHorizontal: 4,
              minHeight: searchHeight,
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
          onPress={() => submit()}
          style={({ pressed }) => [
            styles.button,
            {
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <View style={[styles.arrow, { backgroundColor: colors.action }]}>
            <Ionicons color={colors.onAction} name="arrow-forward" size={19} />
          </View>
        </Pressable>
      </View>
      <SearchPredictions
        products={products}
        query={query}
        active={focused}
        onSearch={submit}
        onSelect={() => {
          setFocused(false);
          input.current?.blur();
        }}
      />
    </SearchSurface>
  );
}

const styles = StyleSheet.create({
  surface: {
    ...searchStyles.frame,
    borderColor: tokens.color.border,
  },
  row: {
    minHeight: searchHeight,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 10,
  },
  input: {
    ...searchStyles.field,
  },
  button: {
    width: searchHeight,
    height: searchHeight,
    alignItems: "center",
    justifyContent: "center",
  },
  arrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
