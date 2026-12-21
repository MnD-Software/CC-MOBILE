import { PinkSimbaPortrait } from "@/features/account/PinkSimba";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/Typography";
import { z } from "zod";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice, Screen, ui as baseUi } from "@/components/ui/Commerce";
import { RequestedTime } from "@/features/commerce/RequestedTime";
import { validRequestTime } from "@/features/commerce/preparation";
import { CustomCakeBudget } from "@/features/studio/CustomCakeBudget";
import {
  DEFAULT_BUDGET,
  customRequestDetails,
  validCakeBudget,
} from "@/features/studio/custom-budget";
import { money } from "@/features/commerce/contracts";
import { useThemedStyles } from "@/theme/ThemeProvider";
import { useScreenActive } from "@/design/useScreenActive";

const enquiry = z.object({
  id: z.string(),
  kind: z.enum(["custom_cake", "corporate", "support"]),
  subject: z.string(),
  details: z.string(),
  status: z.string(),
  revision: z.number().int(),
  quote_minor: z.number().int().nullable(),
  quote_expires_at: z.string().nullable(),
  staff_response: z.string(),
});

export function RequestsScreen() {
  const { customer } = useAuth();
  const { reference } = useLocalSearchParams<{ reference?: string }>();
  return (
    <Screen
      title="Requests & support"
      subtitle="Custom cakes, events and help with orders."
      back
    >
      {customer ? (
        <RequestForm
          key={`${customer.id}:${reference ?? "general"}`}
          owner={customer.id}
        />
      ) : (
        <>
          <Notice message="Sign in to send a request and follow replies from Cake City." />
          <Button label="Sign in" onPress={() => router.push("/sign-in")} />
        </>
      )}
    </Screen>
  );
}

function RequestForm({ owner }: { owner: string }) {
  const active = useScreenActive();
  const initial = useLocalSearchParams<{
    kind?: string;
    details?: string;
    budget?: string;
    preferredDate?: string;
    reference?: string;
  }>();
  const reference =
    typeof initial.reference === "string" &&
    /^(?:APP-[A-Za-z0-9-]+|CC\d{6,10})$/.test(initial.reference)
      ? initial.reference
      : null;
  const [category, setCategory] = useState<"question" | "delivery" | "refund">(
    "question",
  );
  const ui = useThemedStyles(baseUi);
  const client = useQueryClient();
  const key = ["enquiries", owner];
  const requestKey = useRef(randomUUID());
  const [kind, setKind] = useState<"custom_cake" | "corporate" | "support">(
    initial.kind === "support" || initial.kind === "corporate"
      ? initial.kind
      : "custom_cake",
  );
  const isCustom = !reference && kind === "custom_cake";
  const [budget, setBudget] = useState(() =>
    validCakeBudget(initial.budget) ? initial.budget : DEFAULT_BUDGET,
  );
  const [preferredDate, setPreferredDate] = useState(() =>
    typeof initial.preferredDate === "string" &&
    validRequestTime(initial.preferredDate)
      ? initial.preferredDate
      : "",
  );
  const [drafts, setDrafts] = useState(() => {
    const fields = { subject: "", details: "" };
    const values = { custom_cake: fields, corporate: fields, support: fields };
    values[kind] = {
      subject:
        isCustom && initial.kind === "custom_cake" && initial.details
          ? "Custom cake quote"
          : "",
      details: typeof initial.details === "string" ? initial.details : "",
    };
    return values;
  });
  const { subject, details } = drafts[kind];
  const requestDetails = isCustom
    ? customRequestDetails(details, budget, "")
    : details.trim();
  function updateDraft(fields: Partial<typeof drafts.custom_cake>) {
    setDrafts((current) => ({
      ...current,
      [kind]: { ...current[kind], ...fields },
    }));
    requestKey.current = randomUUID();
  }
  const [notice, setNotice] = useState("");
  const query = useQuery({
    enabled: active,
    refetchInterval: active ? 30_000 : false,
    queryKey: key,
    queryFn: async ({ signal }) =>
      enquiry
        .array()
        .parse(await api.get("/v1/account/enquiries", { auth: true, signal })),
    retry: false,
  });
  const submit = useMutation({
    mutationFn: async () =>
      enquiry.parse(
        await api.post(
          reference
            ? `/v1/app-orders/${encodeURIComponent(reference)}/support`
            : "/v1/account/enquiries",
          reference
            ? {
                category,
                details: details.trim(),
                request_key: requestKey.current,
              }
            : {
                kind,
                subject: subject.trim(),
                details: requestDetails,
                ...(isCustom ? { requested_at: preferredDate } : {}),
                request_key: requestKey.current,
              },
          { auth: true },
        ),
      ),
    onSuccess: async () => {
      updateDraft({ subject: "", details: "" });
      if (isCustom) {
        setBudget(DEFAULT_BUDGET);
        setPreferredDate("");
      }
      setNotice("Request saved. Open this screen to check for replies.");
      await client.invalidateQueries({ queryKey: key });
    },
  });
  const accept = useMutation({
    mutationFn: async (item: z.infer<typeof enquiry>) =>
      enquiry.parse(
        await api.post(
          `/v1/account/enquiries/${item.id}/accept`,
          { revision: item.revision },
          { auth: true },
        ),
      ),
    onSuccess: async () => {
      setNotice(
        "Quote accepted. Cake City will arrange payment and fulfilment with you; this has not created a paid order.",
      );
      await client.invalidateQueries({ queryKey: key });
    },
  });
  return (
    <View style={{ gap: 16 }}>
      <Text style={ui.body}>
        {isCustom
          ? "Include the occasion, servings, flavour and any design ideas."
          : !reference && kind === "corporate"
            ? "Include your event, servings, flavour and budget."
            : "Include your order number. Keep passwords and payment credentials private."}
      </Text>
      {reference ? (
        <>
          <Notice message="Your order is linked to this request. Our team reviews refund requests before any payment is reversed." />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(
              [
                ["question", "Order or payment help"],
                ["delivery", "Delivery issue"],
                ["refund", "Request refund review"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                label={label}
                variant={category === value ? "primary" : "outline"}
                disabled={submit.isPending}
                onPress={() => {
                  setCategory(value);
                  requestKey.current = randomUUID();
                }}
              />
            ))}
          </View>
        </>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(
            [
              ["custom_cake", "Custom cake"],
              ["corporate", "Corporate / event"],
              ["support", "Order support"],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              variant={kind === value ? "secondary" : "outline"}
              label={label}
              disabled={submit.isPending}
              onPress={() => {
                setKind(value);
                requestKey.current = randomUUID();
              }}
            />
          ))}
        </View>
      )}
      {!reference ? (
        <Input
          label="Subject"
          value={subject}
          onChangeText={(value) => updateDraft({ subject: value })}
          editable={!submit.isPending}
          maxLength={160}
        />
      ) : null}
      {isCustom ? (
        <View
          pointerEvents={submit.isPending ? "none" : "auto"}
          style={{ gap: 16 }}
        >
          <RequestedTime
            label="Cake date & time"
            value={preferredDate}
            onChange={(value) => {
              setPreferredDate(value);
              requestKey.current = randomUUID();
            }}
          />
          <CustomCakeBudget
            value={budget}
            onChange={(value) => {
              setBudget(value);
              requestKey.current = randomUUID();
            }}
          />
        </View>
      ) : null}
      <Input
        label="Request details"
        value={details}
        onChangeText={(value) => updateDraft({ details: value })}
        error={
          requestDetails.length > 4000
            ? "Shorten your request by " +
              (requestDetails.length - 4000) +
              " characters."
            : undefined
        }
        editable={!submit.isPending}
        multiline
        maxLength={4000}
      />
      <Button
        label="Send request"
        loading={submit.isPending}
        disabled={
          (!reference && subject.trim().length < 3) ||
          details.trim().length < 10 ||
          requestDetails.length > (isCustom ? 3960 : 4000) ||
          (isCustom &&
            (!validCakeBudget(budget) || !validRequestTime(preferredDate))) ||
          submit.isPending
        }
        onPress={() => submit.mutate()}
      />
      {submit.isError ? (
        <Notice
          error
          message={
            submit.error instanceof Error
              ? submit.error.message
              : "Could not confirm your request. Retry without editing to recover the same submission."
          }
        />
      ) : null}
      {accept.isError ? (
        <Notice
          error
          message="The quote could not be accepted. Refresh to check whether it changed or expired."
        />
      ) : null}
      {notice ? <Notice message={notice} /> : null}
      <Button
        variant="outline"
        label="Refresh requests"
        onPress={() => void query.refetch()}
      />
      {query.isError ? (
        <Notice error message="Requests could not load. Please try again." />
      ) : null}
      {query.isPending ? <Notice message="Loading your requests…" /> : null}
      {query.data?.length === 0 ? (
        <View style={{ alignItems: "center", gap: 10, paddingVertical: 12 }}>
          <PinkSimbaPortrait size={68} variant="care" />
          <Notice message="Your requests and staff replies will appear here." />
        </View>
      ) : null}
      {query.data?.map((item) => (
        <View key={item.id} style={[ui.panel, { gap: 10 }]}>
          <Text style={ui.heading}>{item.subject}</Text>
          <Text style={ui.body}>
            {item.kind.replace("_", " ")} · {item.status}
          </Text>
          <Text style={ui.body}>{item.details}</Text>
          {item.staff_response ? (
            <Text style={ui.body}>Cake City: {item.staff_response}</Text>
          ) : null}
          {item.quote_minor !== null ? (
            <Text style={ui.heading}>
              Quote: {money(item.quote_minor / 100)}
            </Text>
          ) : null}
          {item.quote_expires_at ? (
            <Text style={ui.body}>
              Valid until {new Date(item.quote_expires_at).toLocaleString()}
            </Text>
          ) : null}
          {item.status === "quoted" ? (
            <Button
              label="Accept this quote"
              disabled={
                accept.isPending ||
                !item.quote_expires_at ||
                Date.parse(item.quote_expires_at) <= Date.now()
              }
              onPress={() => accept.mutate(item)}
            />
          ) : null}
          {item.status === "accepted" ? (
            <Notice message="Quote accepted. Payment and fulfilment will be arranged by Cake City." />
          ) : null}
        </View>
      ))}
    </View>
  );
}
