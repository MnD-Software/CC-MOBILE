import { useLocalSearchParams, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api, ApiError } from "@/api/client";
import { Feedback, Screen } from "@/components/ui/Commerce";
import { Button } from "@/components/ui/Button";
import { View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { informationParagraphs } from "@/features/account/information-copy";
import websitePrivacy from "@/features/account/website-privacy.json";
import Branches from "../branches";
import { Text } from "@/components/ui/Typography";

export default function InformationPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return slug === "locations-branches" ? (
    <Branches />
  ) : (
    <AppInformation slug={slug} />
  );
}

export function AppInformation({ slug }: { slug: string }) {
  const { colors } = useTheme();
  const page = useQuery({
    queryKey: ["app-page", slug],
    queryFn: async ({ signal }) => {
      try {
        const data = z
          .object({ title: z.string(), body: z.string(), revision: z.string() })
          .parse(
            await api.get("/v1/pages/" + encodeURIComponent(slug), { signal }),
          );
        return { ...data, websiteCopy: false };
      } catch (error) {
        if (
          slug === "privacy-policy" &&
          error instanceof ApiError &&
          error.status === 404
        )
          return { ...websitePrivacy, websiteCopy: true };
        throw error;
      }
    },
  });
  return (
    <Screen title={page.data?.title || "Information"} back>
      {page.isPending ? (
        <Feedback loading />
      ) : page.isError ? (
        <Feedback error={page.error} onRetry={() => void page.refetch()} />
      ) : (
        <View style={{ gap: 16 }}>
          {page.data?.websiteCopy ? (
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              Cake City website policy
            </Text>
          ) : null}
          {informationParagraphs(page.data?.body ?? "").map(
            (paragraph, index) => {
              const heading =
                paragraph.length < 60 && !/[.!?]$/.test(paragraph);
              return (
                <Text
                  selectable
                  key={index}
                  style={{
                    lineHeight: heading ? 24 : 25,
                    fontSize: heading ? 17 : 15,
                    fontWeight: heading ? "700" : "400",
                    color: heading ? colors.ink : colors.cocoa,
                  }}
                >
                  {paragraph}
                </Text>
              );
            },
          )}
        </View>
      )}
      <Button
        variant="outline"
        label="Ask Cake City in the app"
        onPress={() => router.push("/requests")}
      />
    </Screen>
  );
}
