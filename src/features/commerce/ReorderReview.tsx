import { useEffect, useState } from "react";
import { View } from "react-native";
import { create } from "zustand";
import { z } from "zod";
import { useAuth } from "@/auth/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Text } from "@/components/ui/Typography";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { money, plainText, type BagLine } from "./contracts";
import { useBag } from "./store";
import { useCakePlan } from "./cake-plan";
import { restorePlan } from "./saved-plan";
import { PlanSheet } from "./ShopTools";
import { requestTimeLabel } from "./preparation";

const hints = z.array(
  z.object({
    previous_unit_minor: z.number().int().nonnegative().nullish(),
    previous_message: z.string().max(32).default(""),
  }),
);
type Review = {
  owner: string;
  lines: BagLine[];
  previous: z.infer<typeof hints>;
  finish: (result: BagLine[]) => void;
};
const useReview = create<{ request: Review | null }>(() => ({ request: null }));

// Only the live, signed-in account can accept the proposal. Nothing here persists.
export function reviewOrder(
  owner: string | null,
  lines: BagLine[],
  metadata: unknown,
) {
  if (
    !owner ||
    owner !== useBag.getState().owner ||
    useReview.getState().request
  )
    return Promise.resolve<BagLine[]>([]);
  const parsed = hints.safeParse(metadata);
  const previous =
    parsed.success && parsed.data.length === lines.length ? parsed.data : [];
  return new Promise<BagLine[]>((resolve) => {
    const request: Review = {
      owner,
      lines,
      previous,
      finish(result) {
        if (useReview.getState().request !== request) return;
        useReview.setState({ request: null });
        resolve(useBag.getState().owner === owner ? result : []);
      },
    };
    useReview.setState({ request });
  });
}

export function ReorderReview() {
  const { customer } = useAuth();
  const request = useReview((s) => s.request);
  useEffect(() => {
    if (request && request.owner !== customer?.id) request.finish([]);
    return () => {
      if (request) request.finish([]);
    };
  }, [customer?.id, request]);
  useEffect(() => {
    void restorePlan(customer?.id);
  }, [customer?.id]);
  return request && request.owner === customer?.id ? (
    <ReviewForm request={request} />
  ) : null;
}

function ReviewForm({ request }: { request: Review }) {
  const { colors } = useTheme();
  const plan = useCakePlan((s) =>
    s.owner === request.owner ? s.plan : undefined,
  );
  const [schedule, setSchedule] = useState(false);
  const [decision, setDecision] = useState<BagLine[] | null>(null);
  const [lines, setLines] = useState(() =>
    request.lines.map((line) => ({
      ...line,
      selection: { ...line.selection, message: "" },
    })),
  );
  const total = lines.reduce(
    (sum, line) => sum + line.price * line.quantity,
    0,
  );
  function change(index: number, message: string) {
    setLines((current) =>
      current.map((line, i) =>
        i === index
          ? { ...line, selection: { ...line.selection, message } }
          : line,
      ),
    );
  }
  if (schedule)
    return <PlanSheet plan={plan} close={() => setSchedule(false)} />;
  return (
    <BottomSheet
      visible={decision === null}
      onClosed={() => request.finish(decision ?? [])}
      slideFromBottom
      title="Review your reorder"
      onClose={() => setDecision([])}
      footer={
        <Button
          label={"Add to bag · " + money(total)}
          onPress={() => setDecision(lines)}
        />
      }
    >
      <View style={{ gap: 14 }}>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          Current item prices before delivery and discounts. Confirm the
          recipient at checkout.
        </Text>
        <Button
          variant="outline"
          size="sm"
          label={
            plan ? requestTimeLabel(new Date(plan.time)) : "Choose a new date"
          }
          onPress={() => setSchedule(true)}
        />
        {lines.map((line, i) => {
          const hint = request.previous[i];
          const old = hint?.previous_unit_minor;
          const changed = old != null && old !== Math.round(line.price * 100);
          const details = [
            line.selection.size,
            ...(line.selection.variation_attributes ?? []).map((a) => a.value),
          ].filter((x) => x && x !== "Item");
          return (
            <View
              key={i}
              style={{
                gap: 8,
                borderTopWidth: 1,
                borderColor: colors.border,
                paddingTop: 12,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                {line.image ? (
                  <LoadingImage
                    source={{ uri: line.image }}
                    contentFit="cover"
                    style={{ height: 56, width: 56, borderRadius: 14 }}
                  />
                ) : null}
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>
                    {line.quantity} × {plainText(line.name)}
                  </Text>
                  {details.length ? (
                    <Text style={{ fontSize: 13, color: colors.muted }}>
                      {[...new Set(details)].join(" · ")}
                    </Text>
                  ) : null}
                  <Text
                    style={{
                      color: changed ? colors.brandStrong : colors.ink,
                      fontWeight: "600",
                    }}
                  >
                    {changed ? "Was " + money(old / 100) + " · Now " : ""}
                    {money(line.price)} each
                  </Text>
                </View>
              </View>
              {!line.diy_extra &&
              (line.selection.size.endsWith("kg") ||
                !!hint?.previous_message) ? (
                <View style={{ gap: 6 }}>
                  <Input
                    label="New cake message (optional)"
                    value={line.selection.message}
                    maxLength={32}
                    onChangeText={(text) => change(i, text)}
                  />
                  {hint?.previous_message &&
                  hint.previous_message !== line.selection.message ? (
                    <Button
                      size="sm"
                      variant="outline"
                      label={"Reuse “" + hint.previous_message + "”"}
                      onPress={() => change(i, hint.previous_message)}
                    />
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </BottomSheet>
  );
}
