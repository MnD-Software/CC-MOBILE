import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";

type Choice = {
  id: number;
  price_minor: number;
  attributes?: unknown;
};
type Attribute = { name?: string; attribute?: string; value: string };
const attributes = (choice: Choice): Attribute[] =>
  Array.isArray(choice.attributes)
    ? choice.attributes.filter(
        (a): a is Attribute =>
          a != null &&
          typeof a.value === "string" &&
          a.value.trim().length > 0 &&
          ((typeof a.name === "string" && a.name.trim().length > 0) ||
            (typeof a.attribute === "string" && a.attribute.trim().length > 0)),
      )
    : [];
const label = (text: string) =>
  text.replace(/^pa_/, "").replaceAll("-", " ").replaceAll("_", " ");
const name = (a: Attribute) =>
  (typeof a.name === "string" && a.name.trim()) || a.attribute || "";
export function SizeFinishPicker<T extends Choice>({
  variants,
  selected,
  onSelect,
  hideIncludedCream = false,
  compact = false,
}: {
  variants: T[];
  selected: T;
  onSelect: (v: T) => void;
  hideIncludedCream?: boolean;
  compact?: boolean;
}) {
  const { colors } = useTheme();
  const groups = [
    ...new Set(variants.flatMap((v) => attributes(v).map(name))),
  ].filter((group) => {
    if (!hideIncludedCream || !/cream/i.test(group)) return true;
    const values = [
      ...new Set(
        variants.flatMap((v) =>
          attributes(v)
            .filter((a) => name(a) === group)
            .map((a) => a.value),
        ),
      ),
    ];
    return values.length !== 1 || !/^with[-_ ]cream$/i.test(values[0]);
  });
  if (!groups.length)
    return (
      <Text style={{ color: colors.muted }}>
        Original recipe and finish · KES {selected.price_minor / 100}
      </Text>
    );
  return (
    <View style={{ gap: compact ? 8 : 14 }}>
      {groups.map((group) => {
        const values = [
          ...new Set(
            variants.flatMap((v) =>
              attributes(v)
                .filter((a) => name(a) === group)
                .map((a) => a.value),
            ),
          ),
        ];
        const current = attributes(selected).find(
          (a) => name(a) === group,
        )?.value;
        const title = /size|weight/i.test(group)
          ? "Cake size · custom cakes start at 2 kg"
          : /cream/i.test(group)
            ? "Cream"
            : /icing|finish/i.test(group)
              ? "Finish"
              : label(group);
        return (
          <View key={group} style={{ gap: 8 }}>
            <Text
              style={{ color: colors.ink, fontWeight: "700", fontSize: 14 }}
            >
              {title}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {values.map((value) => {
                const matching = variants.filter((v) =>
                  attributes(v).some(
                    (a) => name(a) === group && a.value === value,
                  ),
                );
                const next =
                  matching.find((v) =>
                    attributes(selected).every(
                      (a) =>
                        name(a) === group ||
                        attributes(v).some(
                          (b) => name(b) === name(a) && b.value === a.value,
                        ),
                    ),
                  ) || matching[0];
                // Soft or hard icing is chosen separately in the DIY build step.
                const display = /^with/i.test(value)
                  ? label(value).replace(/^w/, "W")
                  : label(value);
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="radio"
                    accessibilityLabel={`${title}: ${display}`}
                    accessibilityState={{ checked: current === value }}
                    onPress={() => onSelect(next)}
                    style={{
                      paddingVertical: compact ? 8 : 12,
                      paddingHorizontal: compact ? 11 : 15,
                      minHeight: 44,
                      justifyContent: "center",
                      borderRadius: 17,
                      borderWidth: 1,
                      borderColor:
                        current === value ? colors.brandStrong : colors.border,
                      backgroundColor:
                        current === value ? colors.brandLight : colors.surface,
                    }}
                  >
                    <Text
                      style={{
                        color: colors.ink,
                        fontWeight: "700",
                        fontSize: 12,
                      }}
                    >
                      {display}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        );
      })}
      {!compact && (
        <Text
          style={{ color: colors.brandStrong, fontWeight: "800", fontSize: 20 }}
        >
          KES {(selected.price_minor / 100).toLocaleString("en-KE")}
        </Text>
      )}
      <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
        {compact
          ? "Sizes and finishes depend on the recipe."
          : "Only published combinations are selectable. Changing one option may update another to an available recipe."}
      </Text>
    </View>
  );
}
