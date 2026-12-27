import { giftDelivery } from "../celebrations/upcoming";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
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
import { CampaignDateField } from "@/components/ui/CampaignDateField";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { money } from "../commerce/contracts";
import {
  previewMyGift,
  selectCouponCode,
  useCouponWallet,
} from "../commerce/coupon-wallet";
import { InAppPayment } from "../commerce/InAppPayment";
import { GiftArtwork, GiftDesigner } from "./GiftArtwork";

const path = env.reviewCheckout
  ? "/v1/preview/gift-cards"
  : "/v1/account/gift-cards";
type Purchase = {
  deliver_at?: string | null;
  gift_style?: string;
  self?: boolean;
  reference: string;
  state: string;
  kes: number;
  payment_url: string | null;
  recipient_hint: string;
};
type History = {
  scheduling?: boolean;
  preview?: boolean;
  hosted_preview?: boolean;
  enabled: boolean;
  purchases: Purchase[];
  unavailable?: boolean;
};
type Gift = {
  gift_style?: string;
  code: string;
  amount_minor: number;
  description?: string;
  gift_sender?: string;
  gift_message?: string;
  personal?: boolean;
};
type Page = "send" | "received" | "sent";
const states: Record<string, string> = {
  completed: "Delivered to Club",
  scheduled: "Scheduled",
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

function midnightInKenya() {
  const next = new Date(Date.now() + 3 * 3600000);
  next.setUTCHours(21, 0, 0, 0);
  return next.toISOString();
}
function deliveryLabel(iso: string) {
  return (
    new Date(iso).toLocaleString("en-GB", {
      timeZone: "Africa/Nairobi",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " EAT"
  );
}

export function GiftCards() {
  const { customer } = useAuth();
  const client = useQueryClient();
  const { colors, isDark } = useTheme();
  const wallet = useCouponWallet(customer?.id);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { gifts, giftAt, occasion } = useLocalSearchParams<{
    gifts?: string;
    giftAt?: string;
    occasion?: string;
  }>();
  useEffect(() => {
    if ((gifts !== "open" && gifts !== "send") || !customer) return;
    if (gifts === "send") {
      if (occasion) {
        key.current = "";
        setEmail("");
        setDelivery(giftDelivery(giftAt));
        setMessage(
          occasion === "birthday"
            ? "Happy birthday! Pick a cake you love."
            : occasion === "anniversary"
              ? "Happy anniversary! Here’s to another sweet year together."
              : "",
        );
      }
      setPage("send");
      setReview(false);
      setOwnWallet(false);
      setError("");
    }
    setOpen(true);
    router.setParams({
      gifts: undefined,
      giftAt: undefined,
      occasion: undefined,
    });
  }, [gifts, customer, giftAt, occasion]);
  const [page, setPage] = useState<Page>("send");
  const [email, setEmail] = useState("");
  const [ownWallet, setOwnWallet] = useState(false);
  const [design, setDesign] = useState("berry-gold-heart");
  const [amount, setAmount] = useState("2500");
  const kes =
    /^\d{1,6}$/.test(amount) && Number(amount) <= 100000 ? Number(amount) : 0;
  const reviewedPath = useRef("");
  const [message, setMessage] = useState("");
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [delivery, setDelivery] = useState("");
  const [payment, setPayment] = useState<Purchase>();
  const goHome = useRef(false);
  const queued = useRef<Purchase | undefined>(undefined);
  const key = useRef("");
  const lock = useRef(false);
  const history = useQuery<History>({
    queryKey: ["gift-purchases", customer?.id, path],
    enabled: open && !!customer,
    refetchInterval: (query) =>
      open &&
      page === "sent" &&
      query.state.data?.purchases.some((row) => row.state === "scheduled")
        ? 60000
        : false,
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
  const hosted = !env.reviewCheckout && history.data?.hosted_preview === true;
  const test = hosted || (env.reviewCheckout && history.data?.preview === true);
  const canSend = hosted || history.data?.enabled === true;
  const sendPath = hosted ? path + "/preview" : path;
  const sameEmail =
    !!customer?.email &&
    email.trim().toLowerCase() === customer.email.trim().toLowerCase();
  const self = test && (ownWallet || sameEmail);
  const canSchedule =
    canSend && history.data?.scheduling && (test || !sameEmail);
  const scheduled = canSchedule ? delivery : "";
  const received = useQuery({
    queryKey: ["received-gifts", customer?.id],
    enabled: open && !!customer && page === "received",
    refetchInterval:
      open && page === "received" ? (test ? 10000 : 60000) : false,
    queryFn: async ({ signal }) => {
      const data = await api.post<{ coupons: Gift[] }>(
        "/v1/account/coupons/available",
        { saved_codes: [], subtotal_minor: 0 },
        { auth: true, signal },
      );
      return data.coupons.filter(
        (c) => c.personal !== false && c.code.startsWith("gift-"),
      );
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
  function previewSelf() {
    if (!kes || lock.current || goHome.current || !wallet.ready || !customer)
      return;
    previewMyGift(wallet.scope, kes, message, design);
    goHome.current = true;
    setOpen(false);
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
      if (e instanceof ApiError && e.status === 422) {
        const reason = (e.details as { detail?: unknown } | null)?.detail;
        const recipientError =
          !self &&
          typeof reason === "string" &&
          /registered.+customer/i.test(reason);
        setError(
          recipientError
            ? "Enter a registered recipient email."
            : self
              ? "We couldn't add the card to your wallet. Refresh Club and try again."
              : "We couldn't validate this gift. Review your card and try again.",
        );
      } else if (e instanceof ApiError && e.status === 429) {
        setError("Please wait before sending more gifts.");
      } else if (hosted && e instanceof ApiError && e.status === 403) {
        setReview(false);
        void history.refetch();
        setError("No-charge gifts are unavailable. Review your card again.");
      } else
        setError("We couldn't confirm this. Check Sent before trying again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function purchase() {
    if (!kes) return;
    if (delivery && !canSchedule && !(sameEmail && !test)) {
      setError("Scheduling is unavailable. Check the date or choose Send now.");
      return;
    }
    if (review && reviewedPath.current !== sendPath) {
      setReview(false);
      setError("Gift options have changed. Please review your card again.");
      return;
    }
    if (!test && sameEmail) {
      previewSelf();
      return;
    }
    if (
      scheduled &&
      !(
        Date.parse(scheduled) > Date.now() &&
        Date.parse(scheduled) <= Date.now() + 366 * 86400000
      )
    ) {
      setReview(false);
      setError("Choose a future delivery time within one year.");
      return;
    }
    if (!review) {
      if (!self && !z.string().email().safeParse(email.trim()).success) {
        setError("Enter a valid recipient email.");
        return;
      }
      setError("");
      reviewedPath.current = sendPath;
      setReview(true);
      return;
    }
    if (!canSend || (env.reviewCheckout && !test)) return;
    await run(async () => {
      key.current ||= randomUUID();
      const row = await api.post<Purchase>(
        sendPath,
        {
          email: self ? null : email.trim(),
          kes,
          message: message.trim(),
          gift_style: design,
          ...(scheduled ? { deliver_at: scheduled } : {}),
          request_id: key.current,
        },
        { auth: true },
      );
      key.current = "";
      setDelivery("");
      setEmail("");
      setOwnWallet(false);
      setMessage("");
      show(test && row.self && row.state !== "scheduled" ? "received" : "sent");
      void history.refetch();
      if (test) {
        for (const name of [
          "received-gifts",
          "discoverable-promotions",
          "checkout-coupons",
        ])
          void client.invalidateQueries({ queryKey: [name, customer?.id] });
        toast(
          row.state === "scheduled"
            ? "Gift scheduled."
            : row.self
              ? "Gift added to your wallet."
              : "Gift sent.",
        );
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
      else if (latest.state === "scheduled") toast("Your gift is scheduled.");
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
          gap: 7,
          flexBasis: 148,
          flexGrow: 1.2,
          paddingHorizontal: 9,
          minHeight: 60,
          paddingVertical: 7,
          borderRadius: 15,
          backgroundColor: isDark ? "#39182C" : "#FFF0F5",
          borderWidth: 1,
          borderColor: isDark ? "#773351" : "#F3CCDB",
        })}
      >
        <GiftArtwork compact />
        <Text
          style={{
            fontSize: 14,
            fontWeight: "700",
            flex: 1,
            color: colors.brandStrong,
          }}
        >
          Gift cards
        </Text>
        <Ionicons name="chevron-forward" size={14} color={colors.brandStrong} />
      </Pressable>
      <BottomSheet
        title="Gift cards"
        visible={open}
        slideFromBottom
        onClose={() => {
          if (!lock.current) setOpen(false);
        }}
        onClosed={() => {
          if (goHome.current) {
            goHome.current = false;
            router.navigate("/(tabs)");
            return;
          }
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
                      {card.gift_sender ? (
                        <Text style={title}>From {card.gift_sender}</Text>
                      ) : null}
                      <GiftArtwork
                        design={card.gift_style}
                        amount={card.amount_minor / 100}
                        note={card.gift_message ?? card.description}
                      />
                      <Text style={caption}>
                        {card.code.startsWith("gift-demo-")
                          ? "Test checkout only. "
                          : null}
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
                  <View style={{ gap: 9 }}>
                    <GiftArtwork
                      design={design}
                      amount={kes}
                      note={review ? message : undefined}
                    />
                    {!review ? (
                      <GiftDesigner
                        value={design}
                        onChange={(v) => {
                          key.current = "";
                          setDesign(v);
                        }}
                      />
                    ) : null}
                    {!test && customer ? (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                          flexWrap: "wrap",
                        }}
                      >
                        <Button
                          label="Send to myself"
                          variant="secondary"
                          size="sm"
                          icon={
                            <Ionicons
                              name="gift-outline"
                              size={16}
                              color={colors.brandStrong}
                            />
                          }
                          style={{ borderRadius: 22 }}
                          disabled={!kes || busy || !wallet.ready}
                          onPress={previewSelf}
                        />
                        <Text
                          style={{
                            ...caption,
                            minWidth: 110,
                            flex: 1,
                            fontSize: 12,
                            lineHeight: 16,
                          }}
                        >
                          Home preview only. No charge or credit.
                        </Text>
                      </View>
                    ) : null}
                  </View>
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
                      <Text style={title}>Amount · KSh</Text>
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
                              setAmount(String(n));
                              setError("");
                            }}
                            style={{
                              flexGrow: 1,
                              minHeight: 40,
                              paddingHorizontal: 8,
                              borderRadius: 20,
                              borderWidth: 1,
                              borderColor:
                                n === kes ? colors.brandStrong : colors.border,
                              backgroundColor:
                                n === kes ? colors.brandLight : colors.surface,
                              justifyContent: "center",
                              alignItems: "center",
                            }}
                          >
                            <Text
                              style={{
                                fontWeight: n === kes ? "700" : "500",
                                fontSize: 13,
                                fontVariant: ["tabular-nums"],
                                color:
                                  n === kes ? colors.brandStrong : colors.ink,
                              }}
                            >
                              {n.toLocaleString("en-KE")}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      {test ? (
                        <Input
                          label="Custom amount (KSh)"
                          value={amount}
                          placeholder="1 to 100,000"
                          selectTextOnFocus
                          keyboardType="number-pad"
                          inputMode="numeric"
                          editable={!busy}
                          error={
                            kes
                              ? undefined
                              : "Enter a whole amount from KSh 1 to 100,000."
                          }
                          onChangeText={(value) => {
                            key.current = "";
                            setAmount(value.trim());
                            setError("");
                          }}
                        />
                      ) : null}
                      {test ? (
                        <CompactTabs<"friend" | "me">
                          label="Recipient"
                          items={[
                            { id: "friend", label: "Someone else" },
                            { id: "me", label: "My wallet" },
                          ]}
                          value={ownWallet ? "me" : "friend"}
                          onChange={(target) => {
                            key.current = "";
                            setOwnWallet(target === "me");
                            setError("");
                          }}
                          disabled={busy}
                          vivid
                        />
                      ) : null}
                      {!(test && ownWallet) ? (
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
                      {sameEmail && !ownWallet ? (
                        <Text style={caption}>
                          {test
                            ? "This gift will go to your wallet."
                            : "Your own email opens a private preview. No charge or credit."}
                        </Text>
                      ) : test && !self ? (
                        <Text style={caption}>
                          Use the email they registered with Cake City.
                        </Text>
                      ) : null}
                      {canSchedule ? (
                        <View style={{ gap: 8 }}>
                          <Text style={title}>Delivery to Club</Text>
                          <CompactTabs<"now" | "later">
                            vivid
                            label="Gift delivery"
                            items={[
                              { id: "now", label: "Send now" },
                              { id: "later", label: "Schedule" },
                            ]}
                            value={delivery ? "later" : "now"}
                            onChange={(choice) => {
                              key.current = "";
                              setError("");
                              setDelivery(
                                choice === "later" ? midnightInKenya() : "",
                              );
                            }}
                          />
                          {delivery ? (
                            <>
                              <CampaignDateField
                                label="Kenya time"
                                minimumDate={new Date()}
                                value={delivery}
                                onChange={(iso) => {
                                  key.current = "";
                                  setError("");
                                  setDelivery(iso);
                                }}
                              />
                              <Text style={caption}>
                                Set for {deliveryLabel(delivery)}. The card
                                stays hidden until then.
                              </Text>
                            </>
                          ) : null}
                        </View>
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
                  {review ? (
                    <Text style={caption}>
                      {scheduled
                        ? "Deliver to Club on " +
                          deliveryLabel(scheduled) +
                          (test ? "." : " after payment clears.")
                        : test
                          ? "Available immediately in Club."
                          : "Sent to their Club account after payment."}{" "}
                      Use once on an order worth at least {money(kes)},
                      excluding delivery.
                    </Text>
                  ) : null}
                  {delivery && !canSchedule && !history.isPending ? (
                    <Button
                      size="sm"
                      variant="outline"
                      label="Clear scheduled date"
                      onPress={() => {
                        key.current = "";
                        setDelivery("");
                        setError("");
                        setReview(false);
                      }}
                    />
                  ) : null}
                  {test && review ? (
                    <Text style={caption}>
                      No charge. Only valid at test checkout. No cash value.
                    </Text>
                  ) : null}
                  {history.data && !canSend ? (
                    <Text style={caption}>
                      {customer?.role === "admin"
                        ? "Gift purchases require a customer account."
                        : "Sending to others is currently unavailable."}
                    </Text>
                  ) : null}
                  <Button
                    label={
                      !test && sameEmail
                        ? "Preview on Home"
                        : review
                          ? scheduled
                            ? test
                              ? "Schedule gift"
                              : "Pay " + money(kes) + " & schedule"
                            : test
                              ? self
                                ? "Add to my wallet"
                                : "Send gift"
                              : "Pay " + money(kes) + " & send"
                          : "Preview gift"
                    }
                    disabled={
                      busy ||
                      (!test && sameEmail && !wallet.ready) ||
                      (env.reviewCheckout && !test) ||
                      !kes ||
                      (review && !canSend)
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
                      <GiftArtwork compact design={row.gift_style} />
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={title}>{money(row.kes)}</Text>
                        <Text style={caption}>{row.recipient_hint}</Text>
                        {row.deliver_at && row.state === "scheduled" ? (
                          <Text style={caption}>
                            {deliveryLabel(row.deliver_at)}
                          </Text>
                        ) : null}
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
