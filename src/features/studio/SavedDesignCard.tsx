import { DesignActions } from "./DesignActions";
import { useState, type ReactNode } from "react";
import { designCode } from "./design-copy";
import {
  Alert,
  Share,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";

type SavedDesignProps = {
  draft: {
    name: string;
    message: string;
    updated_at: string;
    selections: Record<string, string[]>;
  };
  children: ReactNode;
  busy: boolean;
  onOpen: (quote: boolean) => void;
  onRemove: () => void;
};

export function SavedDesignCard({
  draft,
  children,
  busy,
  onOpen,
  onRemove,
}: SavedDesignProps) {
  const { colors, isDark } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const [confirm, setConfirm] = useState(false);
  const stack = width / fontScale < 285;
  const s = draft.selections;
  const finished = s.finished?.[0] === "yes";
  const palette = [
    ...new Set([...(s.tier_colours ?? s.colour ?? []), ...(s.accent ?? [])]),
  ]
    .filter((v) => /^#[0-9a-f]{6}$/i.test(v))
    .slice(0, 4);
  const kg = s.weight_kg?.[0];
  const tiers = Number(s.tiers?.[0]);
  const details = [
    kg && !/\d\s*kg/i.test(draft.name) ? kg + " kg" : null,
    s.shape?.[0] === "square"
      ? "Square"
      : s.shape?.[0] === "round"
        ? "Round"
        : null,
    tiers > 1 ? tiers + " tiers" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const updated = new Date(draft.updated_at);
  const date = Number.isFinite(updated.valueOf())
    ? updated.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        ...(updated.getFullYear() !== new Date().getFullYear()
          ? { year: "numeric" as const }
          : {}),
      })
    : "";
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 21,
        padding: 10,
        gap: 10,
        borderWidth: 1,
        borderColor: colors.border,
        shadowColor: isDark ? "#000000" : "#64253C",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: isDark ? 0.2 : 0.07,
        shadowRadius: 7,
        elevation: 2,
      }}
    >
      <View
        style={{
          flexDirection: stack ? "column" : "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <View style={{ width: stack ? "68%" : "37%", maxWidth: 156 }}>
          {children}
        </View>
        <View
          style={{
            ...(stack ? { width: "100%" as const } : { flex: 1 }),
            gap: 4,
            minWidth: 0,
            paddingRight: 3,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 4,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "700",
                color: finished ? colors.success : colors.brandStrong,
              }}
            >
              {finished ? "Ready for quote" : "Draft"}
            </Text>
            {date ? (
              <Text style={{ color: colors.muted, fontSize: 11 }}>{date}</Text>
            ) : null}
          </View>
          <Text
            numberOfLines={2}
            style={{
              fontSize: 17,
              letterSpacing: -0.35,
              fontWeight: "700",
              color: colors.ink,
            }}
          >
            {draft.name}
          </Text>
          {details ? (
            <Text style={{ fontSize: 13, color: colors.muted }}>{details}</Text>
          ) : null}
          {draft.message ? (
            <Text numberOfLines={1} style={{ fontSize: 13, color: colors.ink }}>
              “{draft.message}”
            </Text>
          ) : null}
          {palette.length ? (
            <View style={{ flexDirection: "row", gap: 4, marginTop: 3 }}>
              {palette.map((color) => (
                <View
                  key={color}
                  style={{
                    width: 15,
                    height: 15,
                    backgroundColor: color,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: "#56233833",
                  }}
                />
              ))}
            </View>
          ) : null}
        </View>
      </View>
      {finished ? <DesignActions draft={draft} /> : null}
      <Pressable
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={"Share editable copy of " + draft.name}
        style={{
          minHeight: 44,
          gap: 6,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
        }}
        onPress={() => {
          Alert.alert(
            "Share an editable copy?",
            "Anyone with this code can see the cake design, including the message and topper. Your original stays private.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Share copy",
                onPress: async () => {
                  try {
                    const code = designCode(draft);
                    const message =
                      "Make this cake your own in Cake City. Open DIY, then Saved, then Open a shared design. Paste this message.\n" +
                      code;
                    if (
                      typeof navigator !== "undefined" &&
                      navigator.product !== "ReactNative" &&
                      navigator.share
                    )
                      await navigator.share({ text: message });
                    else await Share.share({ message });
                  } catch (e) {
                    if (e instanceof Error && e.name === "AbortError") return;
                    Alert.alert(
                      "Could not share this copy",
                      "Open the cake and save your design again.",
                    );
                  }
                },
              },
            ],
          );
        }}
      >
        <Ionicons name="people-outline" color={colors.brandStrong} size={17} />
        <Text
          style={{ color: colors.brandStrong, fontWeight: "700", fontSize: 13 }}
        >
          Share editable copy
        </Text>
      </Pressable>
      {confirm ? (
        <View style={{ gap: 6 }}>
          <Text
            accessibilityRole="alert"
            style={{ color: colors.ink, fontWeight: "600" }}
          >
            Remove this design from this device?
          </Text>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Button
              label="Keep"
              size="sm"
              variant="outline"
              style={{ flexGrow: 1 }}
              onPress={() => setConfirm(false)}
            />
            <Button
              label="Remove"
              size="sm"
              variant="danger"
              disabled={busy}
              style={{ flexGrow: 1 }}
              onPress={onRemove}
            />
          </View>
        </View>
      ) : (
        <View
          style={{
            flexDirection: "row",
            gap: 6,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <Button
            size="sm"
            label={finished ? "Get quote now" : "Continue creating"}
            disabled={busy}
            onPress={() => onOpen(finished)}
            style={{ flexGrow: 1, flexBasis: 140 }}
          />
          {finished ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Edit " + draft.name}
              disabled={busy}
              onPress={() => onOpen(false)}
              style={({ pressed }) => ({
                width: 46,
                height: 46,
                borderRadius: 16,
                backgroundColor: pressed ? colors.border : colors.surfaceRaised,
                alignItems: "center",
                justifyContent: "center",
              })}
            >
              <Ionicons
                name="pencil-outline"
                size={19}
                color={colors.brandStrong}
              />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Remove " + draft.name}
            disabled={busy}
            onPress={() => setConfirm(true)}
            style={({ pressed }) => ({
              width: 46,
              height: 46,
              borderRadius: 16,
              backgroundColor: pressed ? colors.surfaceRaised : "transparent",
              alignItems: "center",
              justifyContent: "center",
            })}
          >
            <Ionicons name="trash-outline" size={19} color={colors.muted} />
          </Pressable>
        </View>
      )}
    </View>
  );
}
