import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import { z } from "zod";
import { api } from "@/api/client";
import { Text } from "@/components/ui/Typography";
import { SquashSwitch } from "@/components/ui/InteractionMotion";
import { Button } from "@/components/ui/Button";
import { useTheme } from "@/theme/ThemeProvider";

const path = "/v1/admin/catalogue-source";
const schema = z.object({
  woocommerce: z.boolean(),
  available: z.boolean(),
  count: z.number().int().nonnegative(),
  revision: z.number().int().nonnegative(),
});

export function CatalogueSource({
  owner,
  onChange,
}: {
  owner: string;
  onChange: () => void;
}) {
  const { colors } = useTheme();
  const cache = useQueryClient();
  const queryKey = ["catalogue-source", owner];
  const source = useQuery({
    queryKey,
    queryFn: async () => schema.parse(await api.get(path, { auth: true })),
    retry: false,
  });
  const change = useMutation({
    mutationFn: async (woocommerce: boolean) =>
      schema.parse(
        await api.put(
          path,
          { woocommerce, revision: source.data?.revision },
          { auth: true, timeoutMs: 115000 },
        ),
      ),
    retry: false,
    onSuccess: (next) => {
      cache.setQueryData(queryKey, next);
      onChange();
      void cache.invalidateQueries();
    },
    onError: () => {
      void source.refetch();
    },
  });
  const current = source.data;
  if (!current)
    return source.isError ? (
      <Button
        variant="outline"
        label="Retry catalogue settings"
        onPress={() => void source.refetch()}
      />
    ) : null;
  return (
    <View
      style={{
        borderRadius: 18,
        padding: 16,
        gap: 8,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ flex: 1, fontWeight: "800" }}>WooCommerce products</Text>
        <SquashSwitch
          accessibilityLabel="Use WooCommerce products"
          value={current.woocommerce}
          disabled={!current.available || change.isPending || source.isFetching}
          onValueChange={(value) => change.mutate(value)}
        />
      </View>
      <Text style={{ color: colors.muted, fontSize: 13 }}>
        {change.isPending
          ? "Updating the catalogue…"
          : !current.available
            ? "Available only in test checkout with Odoo disconnected."
            : (current.woocommerce
                ? current.count + " products from WooCommerce."
                : "Using app products.") +
              " Prices and delivery fees are shown. Final test payment is KES 0."}
      </Text>
      {change.isError ? (
        <Text accessibilityRole="alert">
          Could not confirm the change. Check the current catalogue and try
          again.
        </Text>
      ) : null}
      {current.woocommerce ? (
        <Button
          label="Refresh products"
          variant="outline"
          disabled={change.isPending || source.isFetching}
          onPress={() => change.mutate(true)}
        />
      ) : null}
    </View>
  );
}
