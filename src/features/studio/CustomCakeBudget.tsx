import { useMemo, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { NumberWheel } from "@/components/ui/NumberWheel";
import { useTheme } from "@/theme/ThemeProvider";
import {
  BUDGET_PRESETS,
  CUSTOM_CAKE_PRICE_NOTE,
  cakeBudgetChoices,
} from "./custom-budget";

const format = (amount: number) => amount.toLocaleString("en-KE");

export function CustomCakeBudget({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors } = useTheme();
  const choices = useMemo(() => cakeBudgetChoices(value), [value]);
  const [draft, setDraft] = useState<number | null>(null);
  const [jump, setJump] = useState(0);
  const selected = draft ?? Math.max(0, choices.indexOf(Number(value)));
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ color: colors.ink, fontSize: 13, fontWeight: "600" }}>
        Your budget
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Choose budget, KES " + format(Number(value))}
        accessibilityState={{ expanded: draft !== null }}
        onPress={() => {
          Keyboard.dismiss();
          setDraft(selected);
        }}
        style={({ pressed }) => ({
          minHeight: 52,
          paddingHorizontal: 15,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 13,
          backgroundColor: pressed ? colors.brandLight : colors.surface,
        })}
      >
        <Text style={{ color: colors.muted, fontSize: 13, fontWeight: "600" }}>
          KES
        </Text>
        <Text
          style={{
            flex: 1,
            color: colors.ink,
            fontSize: 18,
            fontWeight: "600",
            fontVariant: ["tabular-nums"],
          }}
        >
          {format(Number(value))}
        </Text>
        <Ionicons name="chevron-down" color={colors.brandStrong} size={19} />
      </Pressable>
      <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
        {CUSTOM_CAKE_PRICE_NOTE}
      </Text>
      <BottomSheet
        visible={draft !== null}
        scrollable={false}
        title="Your budget in KES"
        onClose={() => setDraft(null)}
        footer={
          <Button
            label={"Use KES " + format(choices[selected])}
            onPress={() => {
              onChange(String(choices[selected]));
              setDraft(null);
            }}
          />
        }
      >
        <View style={{ flexDirection: "row", gap: 8 }}>
          {BUDGET_PRESETS.map((preset) => {
            const active = choices[selected] === Number(preset);
            return (
              <Pressable
                key={preset}
                accessibilityRole="button"
                accessibilityLabel={"KES " + format(Number(preset))}
                accessibilityState={{ selected: active }}
                onPress={() => {
                  setDraft(choices.indexOf(Number(preset)));
                  setJump((n) => n + 1);
                }}
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 44,
                  borderRadius: 12,
                  backgroundColor: active
                    ? colors.brandLight
                    : colors.surfaceRaised,
                  borderWidth: 1,
                  borderColor: active ? colors.brandStrong : colors.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "600",
                    color: active ? colors.brandStrong : colors.ink,
                  }}
                >
                  {format(Number(preset))}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <NumberWheel
          key={jump}
          minimum={0}
          maximum={choices.length - 1}
          value={selected}
          onChange={(index) =>
            setDraft((current) => (current === null ? null : index))
          }
          label="KES"
          formatValue={(index) => format(choices[index])}
        />
      </BottomSheet>
    </View>
  );
}
