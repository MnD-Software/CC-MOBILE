import { performHaptic } from "@/design/haptics";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { CountryCode } from "libphonenumber-js/min";
import { useState } from "react";
import {
  FlatList,
  Keyboard,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Typography";
import { searchHeight } from "@/components/ui/search-styles";
import { useTheme } from "@/theme/ThemeProvider";
import { countries, findCountries } from "./signup-phone";

export function SignupCountryPicker({
  country,
  disabled,
  onChange,
}: {
  country: CountryCode;
  disabled: boolean;
  onChange: (country: CountryCode) => void;
}) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = countries.find((item) => item.id === country)!;
  function close() {
    Keyboard.dismiss();
    setOpen(false);
  }
  return (
    <>
      <Pressable
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={
          "Country code, " + selected.name + " " + selected.prefix
        }
        accessibilityState={{ disabled, expanded: open }}
        onPress={() => {
          Keyboard.dismiss();
          void performHaptic("selection");
          setQuery("");
          setOpen(true);
        }}
        style={({ pressed }) => ({
          minHeight: searchHeight,
          borderRadius: searchHeight / 2,
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          paddingHorizontal: 11,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.background,
          opacity: pressed || disabled ? 0.65 : 1,
        })}
      >
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "600" }}>
          {country}
        </Text>
        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "600" }}>
          {selected.prefix}
        </Text>
        <Ionicons name="chevron-down" size={14} color={colors.muted} />
      </Pressable>
      <BottomSheet
        visible={open}
        title="Country or region"
        onClose={close}
        scrollable={false}
        slideFromBottom
      >
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder="Search country or code"
          accessibilityLabel="Search country or dialling code"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          leading={<Ionicons name="search" size={18} color={colors.muted} />}
        />
        <FlatList
          style={{ height: Math.min(440, height * 0.5), flexShrink: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          data={findCountries(query)}
          keyExtractor={(item) => item.id}
          extraData={country}
          ListEmptyComponent={
            <Text style={{ color: colors.muted }}>No matching countries</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.name + " " + item.prefix}
              accessibilityState={{ selected: item.id === country }}
              onPress={() => {
                if (item.id !== country) void performHaptic("selection");
                onChange(item.id);
                close();
              }}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                minHeight: 48,
                gap: 10,
                paddingVertical: 6,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text style={{ flex: 1, fontSize: 15, color: colors.ink }}>
                {item.name}
              </Text>
              {item.id === country && (
                <Ionicons
                  name="checkmark"
                  size={18}
                  color={colors.brandStrong}
                />
              )}
              <Text style={{ fontWeight: "600", color: colors.brandStrong }}>
                {item.prefix}
              </Text>
            </Pressable>
          )}
        />
      </BottomSheet>
    </>
  );
}
