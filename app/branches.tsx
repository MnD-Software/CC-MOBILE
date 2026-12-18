import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/api/client";
import { Feedback, Screen, useToast } from "@/components/ui/Commerce";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Typography";
import { BakeryScene } from "@/features/account/BakeryScene";
import { useTheme } from "@/theme/ThemeProvider";
import { distanceOptionsSchema } from "@/features/commerce/app-delivery";

const directory = z.object({
  distance_delivery: distanceOptionsSchema.pick({ pickup_stores: true }),
});
export default function Branches() {
  const { colors } = useTheme();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const stores = useQuery({
    queryKey: ["branch-directory"],
    staleTime: 300000,
    queryFn: async ({ signal }) =>
      directory.parse(await api.get("/v1/app-checkout/options", { signal }))
        .distance_delivery.pickup_stores,
  });
  const matches =
    stores.data?.filter((branch) =>
      [branch.name, branch.address]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    ) ?? [];
  return (
    <Screen title="Locations & branches" back>
      <BakeryScene />
      <Input
        accessibilityLabel="Search branches"
        placeholder="Search by branch or area"
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      {stores.isPending ? (
        <Feedback loading />
      ) : stores.isError ? (
        <Feedback error={stores.error} onRetry={() => void stores.refetch()} />
      ) : (
        <>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Text
              accessibilityRole="header"
              style={{ fontSize: 18, fontWeight: "700", color: colors.ink }}
            >
              Pickup locations
            </Text>
            <Text style={{ color: colors.muted, fontSize: 14 }}>
              {matches.length}
            </Text>
          </View>
          {matches.length === 0 ? (
            <Text style={{ color: colors.muted }}>
              {search.trim()
                ? "No matching branches. Try another area."
                : "No pickup locations are listed right now."}
            </Text>
          ) : null}
          {matches.map((branch) => {
            const destination =
              branch.latitude != null && branch.longitude != null
                ? [branch.latitude, branch.longitude].join(",")
                : branch.address || "Cake City " + branch.name + ", Kenya";
            const address = branch.address.replace(/^Cake City,?\s*/i, "");
            const detail = address
              .toLowerCase()
              .startsWith(branch.name.toLowerCase())
              ? address.slice(branch.name.length).replace(/^[,\s]+/, "")
              : address;
            return (
              <Pressable
                key={branch.id}
                accessibilityRole="link"
                accessibilityLabel={"Directions to Cake City, " + branch.name}
                onPress={() =>
                  void Linking.openURL(
                    "https://www.google.com/maps/dir/?api=1&destination=" +
                      encodeURIComponent(destination),
                  ).catch(() => toast("Could not open Maps. Please try again."))
                }
                style={({ pressed }) => ({
                  flexDirection: "row",
                  gap: 12,
                  padding: 16,
                  borderWidth: 1,
                  borderRadius: 20,
                  borderColor: colors.border,
                  backgroundColor: pressed
                    ? colors.surfaceRaised
                    : colors.surface,
                })}
              >
                <View
                  style={{
                    backgroundColor: colors.brandLight,
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name="storefront-outline"
                    color={colors.brandStrong}
                    size={21}
                  />
                </View>
                <View style={{ flex: 1, gap: 5 }}>
                  <Text
                    style={{
                      fontSize: 16,
                      lineHeight: 22,
                      fontWeight: "700",
                      color: colors.ink,
                    }}
                  >
                    {branch.name}
                  </Text>
                  {detail ? (
                    <Text
                      style={{
                        color: colors.muted,
                        lineHeight: 19,
                        fontSize: 13,
                      }}
                    >
                      {detail}
                    </Text>
                  ) : null}
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      marginTop: 5,
                    }}
                  >
                    <Ionicons
                      name="navigate-outline"
                      color={colors.brandStrong}
                      size={15}
                    />
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "600",
                        color: colors.brandStrong,
                      }}
                    >
                      Directions
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </>
      )}
    </Screen>
  );
}
