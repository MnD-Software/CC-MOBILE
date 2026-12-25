import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { money, type BagLine } from "./contracts";
import { HqDeliveryPicker } from "./HqDeliveryPicker";
import { useCheckoutOptions } from "./checkout-options";

// Quotes here are informational. Only checkout can select a delivery destination.
export function BagDeliveryEstimate({
  owner,
  lines,
}: {
  owner: string;
  lines: BagLine[];
}) {
  const { colors } = useTheme();
  const { data, isPending, isError, refetch } = useCheckoutOptions(
    owner,
    lines,
  );
  if (isPending)
    return (
      <Text style={{ color: colors.muted }}>Checking delivery options…</Text>
    );
  if (isError || !data)
    return (
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.muted }}>
          We couldn’t check delivery right now. Your bag is saved.
        </Text>
        <Button
          variant="outline"
          label="Try again"
          onPress={() => void refetch()}
        />
      </View>
    );
  const distance = data.distance_delivery;
  if (
    distance &&
    (distance.enabled || (data.test_checkout && distance.preview))
  )
    return (
      <HqDeliveryPicker
        options={distance}
        fulfilment="delivery"
        onChange={() => {}}
        onAddressSelect={() => {}}
      />
    );
  if (!data.delivery_zones.length)
    return (
      <Text style={{ color: colors.muted }}>
        Delivery is unavailable for this bag.
        {data.pickup_enabled ? " You can choose pickup at checkout." : ""}
      </Text>
    );
  return (
    <View style={{ gap: 12 }}>
      {data.delivery_zones.map((zone) => (
        <View
          key={zone.id}
          style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
        >
          <Text style={{ flex: 1, color: colors.ink }}>{zone.name}</Text>
          <Text style={{ fontWeight: "700", color: colors.brandStrong }}>
            {money(zone.fee_minor / 100)}
          </Text>
        </View>
      ))}
      <Text style={{ fontSize: 13, color: colors.muted }}>
        {data.test_checkout
          ? "Preview only. No payment will be taken."
          : "Confirm your delivery area and fee at checkout."}
      </Text>
    </View>
  );
}
