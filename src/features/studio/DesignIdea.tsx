import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { View } from "react-native";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { conciergeApi } from "@/features/concierge/api";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Commerce";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";

export function DesignIdea({
  occasion,
  budget,
  notes,
  onChange,
}: {
  occasion: string;
  budget: string;
  notes: string;
  onChange: (notes: string) => void;
}) {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const [used, setUsed] = useState(false);
  const status = useQuery({
    queryKey: ["concierge-status"],
    queryFn: ({ signal }) => conciergeApi.status(signal),
    enabled: !!customer,
    retry: false,
    staleTime: 300000,
  });
  const idea = useMutation({
    mutationFn: () =>
      api.post<{ idea: string }>(
        "/v1/concierge/design",
        { occasion, budget: Number(budget) },
        { auth: true, timeoutMs: 32000 },
      ),
  });
  if (!customer || !status.data?.available || used) return null;
  const next = [notes.trim(), idea.data?.idea].filter(Boolean).join("\n");
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>
        Suggest a design shares only your occasion type and budget with our AI
        provider.
      </Text>
      <Button
        size="sm"
        label="Suggest a design"
        variant="outline"
        loading={idea.isPending}
        disabled={idea.isPending}
        onPress={() => idea.mutate()}
      />
      {idea.error ? (
        <Notice error message={idea.error.message} />
      ) : idea.data ? (
        <>
          <Text style={{ color: colors.ink, lineHeight: 21 }}>
            {idea.data.idea}
          </Text>
          {next.length > 3500 ? (
            <Notice message="Shorten your notes to add this idea." />
          ) : (
            <Button
              size="sm"
              label="Use this idea"
              onPress={() => {
                onChange(next);
                setUsed(true);
              }}
            />
          )}
        </>
      ) : null}
    </View>
  );
}
