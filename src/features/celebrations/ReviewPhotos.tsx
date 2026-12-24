import { useState } from "react";
import { Image, View } from "react-native";
import { useQuery, useMutation } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Disclosure } from "@/components/ui/Disclosure";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Commerce";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";

export function ReviewPhoto({
  reference,
  saved,
  refresh,
}: {
  reference: string;
  saved: boolean;
  refresh: () => void;
}) {
  const { colors } = useTheme();
  const action = useMutation({
    mutationFn: async (remove: boolean) => {
      const url =
        "/v1/app-orders/" + encodeURIComponent(reference) + "/review/photo";
      if (remove) {
        await api.delete(url, { auth: true });
        refresh();
        return "Photo removed.";
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        base64: true,
        allowsEditing: true,
        quality: 0.62,
        exif: false,
      });
      if (result.canceled) return;
      const image = result.assets[0]?.base64;
      if (!image || image.length > 2700000)
        throw Error("Choose a smaller cake photo under 2 MB.");
      await api.put(url, { image }, { auth: true, timeoutMs: 45000 });
      refresh();
      return "Photo saved with your review.";
    },
  });
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>
        Optional cake photo · Private to Cake City. Leave out faces and personal
        details.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Button
          size="sm"
          variant="outline"
          label={saved ? "Replace photo" : "Add a cake photo"}
          disabled={action.isPending}
          onPress={() => action.mutate(false)}
        />
        {saved ? (
          <Button
            size="sm"
            variant="ghost"
            label="Remove photo"
            disabled={action.isPending}
            onPress={() => action.mutate(true)}
          />
        ) : null}
      </View>
      {action.error ? (
        <Notice error message={action.error.message} />
      ) : action.data ? (
        <Notice message={action.data} />
      ) : null}
    </View>
  );
}

export function IssueGift() {
  const [email, setEmail] = useState(""),
    [kes, setKes] = useState(""),
    [reference, setReference] = useState("");
  const [confirm, setConfirm] = useState(false);
  const issue = useMutation({
    mutationFn: () =>
      api.post(
        "/v1/admin/gift-cards",
        { email: email.trim(), kes: Number(kes), reference: reference.trim() },
        { auth: true },
      ),
    onSuccess: () => {
      setEmail("");
      setKes("");
      setReference("");
      setConfirm(false);
    },
  });
  const reset = () => {
    setConfirm(false);
    issue.reset();
  };
  return (
    <Disclosure title="Issue a gift card">
      <Notice message="Enter the customer's registered email, the approved amount and a unique approval reference. The gift appears in their rewards and at checkout. It can be used once on an order worth at least its full value." />
      <Input
        label="Customer email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        editable={!issue.isPending}
        onChangeText={(v) => {
          reset();
          setEmail(v);
        }}
      />
      <Input
        label="Value in KES"
        keyboardType="number-pad"
        value={kes}
        editable={!issue.isPending}
        onChangeText={(v) => {
          reset();
          setKes(v);
        }}
      />
      <Input
        label="Approval reference"
        maxLength={50}
        value={reference}
        editable={!issue.isPending}
        onChangeText={(v) => {
          reset();
          setReference(v);
        }}
      />
      {confirm ? (
        <Notice
          message={
            "Issue KES " +
            kes +
            " to " +
            email +
            "? This creates spendable credit."
          }
        />
      ) : null}
      <Button
        size="sm"
        label={confirm ? "Confirm issue" : "Review gift card"}
        disabled={
          issue.isPending ||
          !email.includes("@") ||
          !/^\d+$/.test(kes) ||
          Number(kes) < 1 ||
          Number(kes) > 100000 ||
          !/^[-a-z0-9_]{4,50}$/i.test(reference.trim())
        }
        onPress={() => (confirm ? issue.mutate() : setConfirm(true))}
      />
      {issue.isSuccess ? (
        <Notice message="Gift card issued. Available in the customer’s checkout." />
      ) : issue.error ? (
        <Notice error message={issue.error.message} />
      ) : null}
    </Disclosure>
  );
}
type Feedback = {
  reference: string;
  order_id: number;
  rating: number;
  comment: string;
  has_photo?: boolean;
};
function PhotoInbox() {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const [active, setActive] = useState<number>();
  const reviews = useQuery({
    queryKey: ["review-inbox", customer?.id],
    queryFn: () =>
      api.get<Feedback[]>("/v1/admin/order-reviews?photos_only=true", {
        auth: true,
      }),
    gcTime: 0,
  });
  const photo = useQuery({
    queryKey: ["review-photo", customer?.id, active],
    queryFn: () =>
      api.get<{ jpeg: string }>(
        "/v1/admin/order-reviews/" + active + "/photo",
        { auth: true },
      ),
    enabled: !!active,
    gcTime: 0,
  });
  return (
    <View style={{ gap: 8 }}>
      {reviews.error ? (
        <Notice error message={reviews.error.message} />
      ) : reviews.data?.length === 0 ? (
        <Notice message="No customer photos yet." />
      ) : null}
      {reviews.data
        ?.filter((x) => x.has_photo)
        .map((r) => (
          <View key={r.order_id} style={{ gap: 6 }}>
            <Button
              size="sm"
              variant="outline"
              label={r.reference + " · " + r.rating + " ★"}
              onPress={() =>
                setActive(active === r.order_id ? undefined : r.order_id)
              }
            />
            {active === r.order_id ? (
              <>
                <Text style={{ color: colors.ink }}>{r.comment}</Text>
                {photo.data ? (
                  <Image
                    accessibilityLabel="Customer cake photo"
                    source={{
                      uri: "data:image/jpeg;base64," + photo.data.jpeg,
                    }}
                    style={{ width: "100%", height: 220, borderRadius: 15 }}
                    resizeMode="contain"
                  />
                ) : photo.error ? (
                  <Notice error message={photo.error.message} />
                ) : null}
              </>
            ) : null}
          </View>
        ))}
    </View>
  );
}
export function CelebrationTools() {
  const { customer } = useAuth();
  if (
    !customer ||
    !["admin", "staff", "ecommerce_manager", "customer_service"].includes(
      customer.role,
    )
  )
    return null;
  return (
    <>
      {customer.role === "admin" ? <IssueGift /> : null}
      <Disclosure title="Customer cake photos">
        <PhotoInbox />
      </Disclosure>
    </>
  );
}
