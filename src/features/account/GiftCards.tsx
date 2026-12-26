import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { z } from "zod";
import { api, ApiError } from "@/api/client";
import { env } from "@/config/env";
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

const path = env.reviewCheckout
  ? "/v1/preview/gift-cards"
  : "/v1/account/gift-cards";
type Purchase = {
  self?: boolean;
  reference: string;
  state: string;
  kes: number;
  payment_url: string | null;
  recipient_hint: string;
};
type History = {
  preview?: boolean;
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

const greetings = [
  ["Birthday", "Happy birthday! Pick a cake you love."],
  ["Thank you", "A sweet thank-you for everything you do."],
  ["Just because", "A little joy, just for you."],
] as const;

function GiftArtwork({
  amount,
  note,
  compact = false,
}: {
  amount?: number;
  note?: string;
  compact?: boolean;
}) {
  const ribbon = compact ? 9 : 18;
  return (
    <LinearGradient
      colors={["#52052F", "#98004D", "#DA1D70", "#F7628D"]}
      locations={[0, 0.44, 0.78, 1]}
      start={{ x: 0, y: 0.85 }}
      end={{ x: 1, y: 0 }}
      style={{
        position: "relative",
        overflow: "hidden",
        borderRadius: compact ? 12 : 20,
        width: compact ? 78 : "100%",
        minHeight: compact ? 52 : 148,
        padding: compact ? 0 : 17,
        justifyContent: "center",
        gap: 12,
        borderWidth: 1,
        borderColor: "#E9749C",
      }}
    >
      <View
        pointerEvents="none"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      >
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              width: 210 + i * 21,
              height: 210 + i * 21,
              borderRadius: 170,
              borderWidth: 1,
              borderColor: "#FFFFFF24",
              right: -97 - i * 10,
              bottom: -122 - i * 10,
            }}
          />
        ))}
        <LinearGradient
          colors={["#CA843F", "#FFF1BB", "#F5BE6A", "#FFE6A9"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            width: ribbon,
            position: "absolute",
            top: 0,
            bottom: 0,
            right: compact ? 13 : 38,
          }}
        />
        <View
          style={{
            position: "absolute",
            top: compact ? 7 : 14,
            right: compact ? 2 : 14,
            width: compact ? 31 : 66,
            height: compact ? 31 : 66,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#76013F",
            borderRadius: 40,
            borderWidth: compact ? 1 : 2,
            borderColor: "#FFDC95",
          }}
        >
          <SimbaBadge kind="rewards" size={compact ? 27 : 56} />
        </View>
      </View>
      {compact ? (
        <Ionicons
          name="gift-outline"
          color="#FFE9BB"
          size={23}
          style={{ marginLeft: 10 }}
        />
      ) : (
        <View style={{ gap: 9, paddingRight: 68 }}>
          <Text
            style={{
              color: "#FFE7B5",
              fontSize: 11,
              fontWeight: "800",
              letterSpacing: 1.3,
            }}
          >
            CAKE CITY · GIFT
          </Text>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{ fontSize: 28, fontWeight: "800", color: "white" }}
          >
            {money(amount ?? 0)}
          </Text>
          <Text style={{ color: "#FFF3F7", fontSize: 14, lineHeight: 19 }}>
            {note?.trim() || "A little joy for you"}
          </Text>
        </View>
      )}
    </LinearGradient>
  );
}

export function GiftCards() {
  const { customer } = useAuth();
  const client = useQueryClient();
  const { colors } = useTheme();
  const wallet = useCouponWallet(customer?.id);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { gifts } = useLocalSearchParams<{ gifts?: string }>();
  useEffect(() => {
    if ((gifts !== "open" && gifts !== "send") || !customer) return;
    if (gifts === "send") {
      setPage("send");
      setReview(false);
      setOwnWallet(false);
      setError("");
    }
    setOpen(true);
    router.setParams({ gifts: undefined });
  }, [gifts, customer]);
  const [page, setPage] = useState<Page>("send");
  const [email, setEmail] = useState("");
  const [ownWallet, setOwnWallet] = useState(false);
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
    queryKey: ["gift-purchases", customer?.id, path],
    enabled: open && !!customer,
    queryFn: async ({ signal }): Promise<History> => {
      try {
        return await api.get<History>(path, { auth: true, signal });
      } catch (error) {
        // Older servers still support received cards through the coupon wallet.
        if (
          !env.reviewCheckout &&
          error instanceof ApiError &&
          error.status === 404
        )
          return { enabled: false, purchases: [], unavailable: true };
        throw error;
      }
    },
    retry: false,
    staleTime: 0,
  });
  const test = env.reviewCheckout && history.data?.preview === true;
  const self = test && ownWallet;
  const received = useQuery({
    queryKey: ["received-gifts", customer?.id],
    enabled: open && !!customer && page === "received",
    refetchInterval: test && open && page === "received" ? 10000 : false,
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
          ? test
            ? "We couldn't find that email. Ask them to register in this version of Cake City."
            : "Enter another customer’s registered Cake City email."
          : "We couldn’t confirm this. Check Sent before trying again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function purchase() {
    if (!review) {
      if (!self && !z.string().email().safeParse(email.trim()).success) {
        setError("Enter a valid recipient email.");
        return;
      }
      setError("");
      setReview(true);
      return;
    }
    if (!history.data?.enabled || (env.reviewCheckout && !test)) return;
    await run(async () => {
      key.current ||= randomUUID();
      const row = await api.post<Purchase>(
        path,
        {
          email: self ? null : email.trim(),
          kes,
          message: message.trim(),
          request_id: key.current,
        },
        { auth: true },
      );
      key.current = "";
      setEmail("");
      setOwnWallet(false);
      setMessage("");
      show(test && row.self ? "received" : "sent");
      void history.refetch();
      if (test) {
        for (const name of [
          "received-gifts",
          "discoverable-promotions",
          "checkout-coupons",
        ])
          void client.invalidateQueries({ queryKey: [name, customer?.id] });
        toast(row.self ? "Gift added to your wallet." : "Gift sent.");
      } else if (row.payment_url) pay(row);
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
        <GiftArtwork compact />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={title}>Gift cards</Text>
          <Text style={caption}>Send a treat or open your gifts</Text>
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
                        padding: 10,
                        borderRadius: 16,
                        gap: 9,
                        backgroundColor: colors.surfaceRaised,
                      }}
                    >
                      <GiftArtwork
                        amount={card.amount_minor / 100}
                        note={card.description}
                      />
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
                  <GiftArtwork amount={kes} note={message} />
                  {review ? (
                    <View
                      style={{
                        gap: 4,
                        backgroundColor: colors.surfaceRaised,
                        padding: 12,
                        borderRadius: 15,
                      }}
                    >
                      <Text style={caption}>Sending to</Text>
                      <Text selectable style={title}>
                        {self ? "My wallet" : email.trim()}
                      </Text>
                    </View>
                  ) : (
                    <>
                      <Text style={title}>Choose an amount · KSh</Text>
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
                              borderRadius: 13,
                              borderWidth: 1,
                              borderColor:
                                n === kes ? colors.action : colors.border,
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
                      {test ? (
                        <CompactTabs<"friend" | "me">
                          label="Recipient"
                          items={[
                            { id: "friend", label: "Someone else" },
                            { id: "me", label: "My wallet" },
                          ]}
                          value={self ? "me" : "friend"}
                          onChange={(target) => {
                            key.current = "";
                            setOwnWallet(target === "me");
                            setError("");
                          }}
                          disabled={busy}
                          vivid
                        />
                      ) : null}
                      {!self ? (
                        <Input
                          label={
                            test
                              ? "Recipient email"
                              : "Recipient’s Cake City email"
                          }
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
                      ) : null}
                      {test && !self ? (
                        <Text style={caption}>
                          Enter the email they registered with in this version
                          of Cake City.
                        </Text>
                      ) : null}
                      <Input
                        label="Personal message (optional)"
                        maxLength={160}
                        value={message}
                        onChangeText={(v) => {
                          key.current = "";
                          setMessage(v);
                        }}
                      />
                      <View
                        style={{
                          flexDirection: "row",
                          gap: 6,
                          flexWrap: "wrap",
                        }}
                      >
                        {greetings.map(([label, text]) => (
                          <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityLabel={"Use " + label + " message"}
                            accessibilityState={{ selected: message === text }}
                            onPress={() => {
                              key.current = "";
                              setMessage(text);
                            }}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 9,
                              borderRadius: 14,
                              backgroundColor:
                                message === text
                                  ? colors.brandLight
                                  : colors.surfaceRaised,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: "700",
                                color: colors.brandStrong,
                              }}
                            >
                              {label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </>
                  )}
                  <Text style={caption}>
                    {test
                      ? "Available immediately in Club."
                      : "Sent to their Club account after payment."}{" "}
                    Use once on an order worth at least {money(kes)}, excluding
                    delivery.
                  </Text>
                  {test && review ? (
                    <Text style={caption}>
                      No charge. This card only works here and has no cash
                      value.
                    </Text>
                  ) : null}
                  {history.data && !history.data.enabled ? (
                    <Text style={caption}>
                      {customer?.role === "admin"
                        ? "Gift purchases require a customer account."
                        : "Gift purchases are unavailable here. You can still preview a gift or use a received card."}
                    </Text>
                  ) : null}
                  <Button
                    label={
                      review
                        ? test
                          ? self
                            ? "Add to my wallet"
                            : "Send gift"
                          : "Pay " + money(kes) + " & send"
                        : "Preview gift"
                    }
                    disabled={
                      busy ||
                      (env.reviewCheckout && !test) ||
                      (review && !history.data?.enabled)
                    }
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
                    <View
                      style={{
                        flexDirection: "row",
                        gap: 12,
                        alignItems: "center",
                      }}
                    >
                      <GiftArtwork compact />
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={title}>{money(row.kes)}</Text>
                        <Text style={caption}>{row.recipient_hint}</Text>
                        <Text
                          style={{
                            color: colors.brandStrong,
                            fontSize: 12,
                            fontWeight: "700",
                          }}
                        >
                          {states[row.state] ?? "Checking"}
                        </Text>
                      </View>
                    </View>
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
