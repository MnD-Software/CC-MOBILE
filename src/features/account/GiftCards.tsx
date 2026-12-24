import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { z } from "zod";
import { api, ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { CompactTabs } from "@/components/ui/CompactTabs";
import { Feedback, Notice, useToast } from "@/components/ui/Commerce";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { money } from "../commerce/contracts";
import { selectCouponCode, useCouponWallet } from "../commerce/coupon-wallet";
import { InAppPayment } from "../commerce/InAppPayment";
import { SimbaBadge } from "./PinkSimba";

const path = "/v1/account/gift-cards";
type Purchase = {
  reference: string;
  state: string;
  kes: number;
  payment_url: string | null;
  recipient_hint: string;
};
type History = {
  enabled: boolean;
  purchases: Purchase[];
  unavailable?: boolean;
};
type Gift = { code: string; amount_minor: number; description?: string };
type Page = "send" | "received" | "sent";
const states: Record<string, string> = {
  completed: "Sent",
  failed: "Payment failed",
  reversed: "Reversed",
  pending: "Awaiting payment",
  creating: "Checking payment",
  uncertain: "Awaiting confirmation",
  review: "Contact Cake City",
};

export function GiftCards() {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const wallet = useCouponWallet(customer?.id);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { gifts } = useLocalSearchParams<{ gifts?: string }>();
  useEffect(() => {
    if (gifts !== "open" || !customer) return;
    setOpen(true);
    router.setParams({ gifts: undefined });
  }, [gifts, customer]);
  const [page, setPage] = useState<Page>("send");
  const [email, setEmail] = useState("");
  const [kes, setKes] = useState(2500);
  const [message, setMessage] = useState("");
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [payment, setPayment] = useState<Purchase>();
  const queued = useRef<Purchase | undefined>(undefined);
  const key = useRef("");
  const lock = useRef(false);
  const history = useQuery({
    queryKey: ["gift-purchases", customer?.id],
    enabled: open && !!customer,
    queryFn: async ({ signal }): Promise<History> => {
      try {
        return await api.get<History>(path, { auth: true, signal });
      } catch (error) {
        // Older servers still support received cards through the coupon wallet.
        if (error instanceof ApiError && error.status === 404)
          return { enabled: false, purchases: [], unavailable: true };
        throw error;
      }
    },
    retry: false,
    staleTime: 0,
  });
  const received = useQuery({
    queryKey: ["received-gifts", customer?.id],
    enabled: open && !!customer && page === "received",
    queryFn: async ({ signal }) => {
      const data = await api.post<{ coupons: Gift[] }>(
        "/v1/account/coupons/available",
        { saved_codes: [], subtotal_minor: 0 },
        { auth: true, signal },
      );
      return data.coupons.filter((c) => c.code.startsWith("gift-"));
    },
    staleTime: 0,
  });
  const caption = { fontSize: 13, lineHeight: 18, color: colors.muted };
  const title = { fontSize: 15, fontWeight: "700" as const, color: colors.ink };
  function show(tab: Page) {
    setError("");
    setPage(tab);
    setReview(false);
  }
  function pay(row: Purchase) {
    queued.current = row;
    setOpen(false);
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 422
          ? "Enter another customer’s registered Cake City email."
          : "We couldn’t confirm this. Check Sent before trying again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function purchase() {
    if (!review) {
      if (!z.string().email().safeParse(email.trim()).success) {
        setError("Enter a valid recipient email.");
        return;
      }
      setError("");
      setReview(true);
      return;
    }
    await run(async () => {
      key.current ||= randomUUID();
      const row = await api.post<Purchase>(
        path,
        {
          email: email.trim(),
          kes,
          message: message.trim(),
          request_id: key.current,
        },
        { auth: true },
      );
      key.current = "";
      setEmail("");
      setMessage("");
      show("sent");
      void history.refetch();
      if (row.payment_url) pay(row);
    });
  }
  function verify(row: Purchase, resume = false) {
    void run(async () => {
      const latest = await api.post<Purchase>(
        path + "/" + row.reference + "/verify",
        {},
        { auth: true },
      );
      await history.refetch();
      if (resume && latest.payment_url) pay(latest);
      else if (latest.state === "completed") toast("Gift card sent.");
    });
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Gift cards. Send or use a gift card"
        onPress={() => {
          if (!customer) {
            router.push("/sign-in");
            return;
          }
          show("send");
          setOpen(true);
        }}
        style={({ pressed }) => ({
          opacity: pressed ? 0.8 : 1,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 12,
          borderRadius: 19,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        })}
      >
        <LinearGradient
          colors={["#DE287B", "#90094D"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: 66,
            height: 44,
            borderRadius: 10,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <View
            style={{
              position: "absolute",
              left: 10,
              width: 5,
              height: "100%",
              backgroundColor: "#FFD396",
            }}
          />
          <View style={{ marginLeft: 12 }}>
            <SimbaBadge kind="rewards" size={39} />
          </View>
        </LinearGradient>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={title}>Gift cards</Text>
          <Text style={caption}>Send a gift or use one you received</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.brandStrong} />
      </Pressable>
      <BottomSheet
        title="Gift cards"
        visible={open}
        slideFromBottom
        onClose={() => {
          if (!lock.current) setOpen(false);
        }}
        onClosed={() => {
          if (queued.current) {
            setPayment(queued.current);
            queued.current = undefined;
          }
        }}
      >
        <View style={{ gap: 13 }}>
          <CompactTabs<Page>
            label="Gift cards"
            items={[
              { id: "send", label: "Send" },
              { id: "received", label: "Received" },
              { id: "sent", label: "Sent" },
            ]}
            value={page}
            onChange={show}
            disabled={busy}
            slide
            vivid
          />
          {page === "received" ? (
            <>
              {received.isError ? (
                <Feedback
                  error={received.error}
                  onRetry={() => void received.refetch()}
                />
              ) : received.isPending ? (
                <Text style={caption}>Checking your gifts…</Text>
              ) : received.data.length ? (
                received.data.map((card) => {
                  const selected = wallet.selected === card.code;
                  return (
                    <View
                      key={card.code}
                      style={{
                        padding: 15,
                        borderRadius: 16,
                        gap: 9,
                        backgroundColor: colors.brandLight,
                      }}
                    >
                      <Text style={title}>
                        {money(card.amount_minor / 100)} gift card
                      </Text>
                      {!!card.description && (
                        <Text style={caption}>{card.description}</Text>
                      )}
                      <Text style={caption}>
                        Use once on an order of {money(card.amount_minor / 100)}{" "}
                        or more before delivery.
                      </Text>
                      <Button
                        size="sm"
                        disabled={!wallet.ready || busy}
                        label={
                          selected ? "Remove from checkout" : "Use at checkout"
                        }
                        onPress={() =>
                          void run(async () => {
                            await selectCouponCode(
                              wallet.scope,
                              selected ? null : card.code,
                            );
                            toast(
                              selected
                                ? "Gift card removed."
                                : "Gift card selected for checkout.",
                            );
                          })
                        }
                      />
                    </View>
                  );
                })
              ) : (
                <Text style={caption}>
                  Your gift cards will appear here automatically. No code
                  needed.
                </Text>
              )}
            </>
          ) : (
            <>
              {history.isError ? (
                <Feedback
                  error={history.error}
                  onRetry={() => void history.refetch()}
                />
              ) : null}
              {page === "send" ? (
                <>
                  <LinearGradient
                    colors={["#780341", "#C90C6C", "#EB487C"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ borderRadius: 19, padding: 18, gap: 7 }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <View style={{ flex: 1, gap: 6 }}>
                        <Text
                          style={{
                            color: "#FFE9C4",
                            fontWeight: "600",
                            fontSize: 13,
                          }}
                        >
                          Cake City gift card
                        </Text>
                        <Text
                          style={{
                            fontSize: 25,
                            fontWeight: "800",
                            color: "white",
                          }}
                        >
                          {money(kes)}
                        </Text>
                      </View>
                      <SimbaBadge kind="rewards" size={62} />
                    </View>
                    <Text
                      style={{ color: "white", fontSize: 14, lineHeight: 19 }}
                    >
                      {message.trim() || "A little joy for you"}
                    </Text>
                  </LinearGradient>
                  {review ? (
                    <Text style={title}>For {email.trim()}</Text>
                  ) : (
                    <>
                      <View
                        style={{
                          flexDirection: "row",
                          gap: 6,
                          flexWrap: "wrap",
                        }}
                      >
                        {[500, 1000, 2500, 5000].map((n) => (
                          <Pressable
                            accessibilityRole="radio"
                            accessibilityState={{ checked: n === kes }}
                            key={n}
                            onPress={() => {
                              key.current = "";
                              setKes(n);
                            }}
                            style={{
                              flexGrow: 1,
                              minHeight: 42,
                              paddingHorizontal: 9,
                              borderRadius: 21,
                              backgroundColor:
                                n === kes
                                  ? colors.action
                                  : colors.surfaceRaised,
                              justifyContent: "center",
                              alignItems: "center",
                            }}
                          >
                            <Text
                              style={{
                                fontWeight: "700",
                                fontSize: 13,
                                color: n === kes ? colors.onAction : colors.ink,
                              }}
                            >
                              {n.toLocaleString("en-KE")}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <Input
                        label="Recipient’s Cake City email"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        value={email}
                        onChangeText={(v) => {
                          key.current = "";
                          setEmail(v);
                        }}
                        maxLength={320}
                      />
                      <Input
                        label="Personal message (optional)"
                        maxLength={160}
                        value={message}
                        onChangeText={(v) => {
                          key.current = "";
                          setMessage(v);
                        }}
                      />
                    </>
                  )}
                  <Text style={caption}>
                    After payment, the card goes straight to their Club account.
                    They can use it once on an order worth at least the gift
                    amount before delivery.
                  </Text>
                  {history.data && !history.data.enabled ? (
                    <Text style={caption}>
                      Purchases are currently paused. You can still preview your
                      gift and view received cards.
                    </Text>
                  ) : null}
                  <Button
                    label={
                      review ? "Pay " + money(kes) + " & send" : "Preview gift"
                    }
                    disabled={busy || (review && !history.data?.enabled)}
                    onPress={() => void purchase()}
                  />
                  {review ? (
                    <Button
                      label="Edit gift"
                      variant="ghost"
                      disabled={busy}
                      onPress={() => show("send")}
                    />
                  ) : null}
                </>
              ) : history.isPending ? (
                <Text style={caption}>Checking payments…</Text>
              ) : history.data?.purchases.length ? (
                history.data.purchases.map((row) => (
                  <View
                    key={row.reference}
                    style={{
                      padding: 14,
                      gap: 8,
                      borderRadius: 15,
                      backgroundColor: colors.surfaceRaised,
                    }}
                  >
                    <Text style={title}>
                      {money(row.kes)} · {states[row.state] ?? "Checking"}
                    </Text>
                    <Text style={caption}>{row.recipient_hint}</Text>
                    {row.payment_url ? (
                      <Button
                        size="sm"
                        disabled={busy}
                        label="Continue payment"
                        onPress={() => verify(row, true)}
                      />
                    ) : null}
                    {["pending", "creating", "uncertain"].includes(
                      row.state,
                    ) ? (
                      <Button
                        size="sm"
                        disabled={busy}
                        label="Check payment"
                        variant="outline"
                        onPress={() => verify(row)}
                      />
                    ) : null}
                    {["uncertain", "review"].includes(row.state) ? (
                      <Text selectable style={caption}>
                        Contact Cake City before paying again. Reference{" "}
                        {row.reference}
                      </Text>
                    ) : null}
                  </View>
                ))
              ) : !history.isError ? (
                <Text style={caption}>
                  {history.data?.unavailable
                    ? "Sent gifts are temporarily unavailable."
                    : "Gifts you send will appear here."}
                </Text>
              ) : null}
            </>
          )}
          {error ? <Notice error message={error} /> : null}
        </View>
      </BottomSheet>
      {payment?.payment_url ? (
        <InAppPayment
          url={payment.payment_url}
          onClose={() => {
            const row = payment;
            setPayment(undefined);
            show("sent");
            setOpen(true);
            verify(row);
          }}
        />
      ) : null}
    </>
  );
}
