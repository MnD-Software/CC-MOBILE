import { CampaignDateField } from "@/components/ui/CampaignDateField";
import { DurationField } from "@/components/ui/DurationField";
import { useRef, useState } from "react";
import { View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { WorkspaceArt } from "./WorkspaceArt";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Typography";
import { Screen, Notice, Feedback } from "@/components/ui/Commerce";
import { Disclosure } from "@/components/ui/Disclosure";

type Program = {
  automatic_birthdays: boolean;
  birthday_reward_product_id: number | null;
  reminders: boolean;
  inactive_days: number;
  reminder_cooldown_days: number;
  referral_points: number;
  referral_minimum_kes: number;
  referral_annual_limit: number;
  bonus_windows: {
    name: string;
    starts_at: string;
    ends_at: string;
    multiplier: number;
  }[];
  stamps_enabled: boolean;
  stamps_target: number;
  stamp_minimum_kes: number;
  stamp_reward_minor: number;
  stamp_reward_product_id: number | null;
};
export function LoyaltyTools() {
  const { customer } = useAuth();
  const manager = ["admin", "ecommerce_manager", "marketing_manager"].includes(
    customer?.role ?? "",
  );
  const counter = [
    "admin",
    "staff",
    "ecommerce_manager",
    "branch_manager",
    "sales",
  ].includes(customer?.role ?? "");
  return (
    <Screen
      title="Loyalty and staff benefits"
      subtitle="Member service and reward rules"
      back
    >
      <WorkspaceArt id="club" />
      {counter ? <CounterTools /> : null}
      {manager ? <ProgramEditor /> : null}
      {["admin", "ecommerce_manager"].includes(customer?.role ?? "") ? (
        <EmployeeEnrollment />
      ) : null}
      {!counter && !manager ? (
        <Notice
          error
          message="Your role does not have access to these tools."
        />
      ) : null}
    </Screen>
  );
}
function CounterTools() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const scanLock = useRef(false);
  const [barcode, setBarcode] = useState("");
  const [reference, setReference] = useState("");
  const [member, setMember] = useState<{
    member_id: string;
    name: string;
    points: number;
    tier: string;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function lookup(value = barcode) {
    setBusy(true);
    setMessage("");
    setMember(null);
    try {
      setMember(
        await api.post(
          "/v1/admin/club/lookup",
          { barcode: value.trim() },
          { auth: true },
        ),
      );
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Disclosure title="Counter · scan a membership card">
      <Button
        label="Scan barcode"
        onPress={() =>
          void (async () => {
            if (permission?.granted || (await requestPermission()).granted) {
              scanLock.current = false;
              setScanning(true);
            }
          })()
        }
      />
      {scanning ? (
        <>
          <View style={{ height: 220 }}>
            <CameraView
              style={{ flex: 1 }}
              barcodeScannerSettings={{ barcodeTypes: ["code128"] }}
              onBarcodeScanned={({ data }) => {
                if (scanLock.current) return;
                scanLock.current = true;
                setScanning(false);
                setBarcode(data);
                void lookup(data);
              }}
            />
          </View>
          <Button label="Close camera" onPress={() => setScanning(false)} />
        </>
      ) : null}
      <Input
        label="Member number or barcode"
        returnKeyType="search"
        onSubmitEditing={() => {
          if (!busy && barcode.trim()) void lookup();
        }}
        value={barcode}
        onChangeText={(v) => {
          setBarcode(v);
          setMember(null);
        }}
        autoCapitalize="none"
      />
      <Button
        label="Find member"
        disabled={busy}
        onPress={() => void lookup()}
      />
      {member ? (
        <>
          <Text>
            {member.name} · {member.tier} · {member.points} points
          </Text>
          <Input
            label="Paid order number"
            value={reference}
            onChangeText={setReference}
          />
          <Button
            label="Reconcile purchase rewards"
            disabled={busy || !reference}
            onPress={() =>
              void (async () => {
                setBusy(true);
                try {
                  await api.post(
                    "/v1/admin/club/counter/reconcile",
                    { barcode: barcode.trim(), reference: reference.trim() },
                    { auth: true },
                  );
                  await lookup();
                  setMessage(
                    "Verified purchase rewards reconciled. Existing rewards are preserved.",
                  );
                } catch (e) {
                  setMessage((e as Error).message);
                } finally {
                  setBusy(false);
                }
              })()
            }
          />
          <Text>
            Purchases must already have verified payment. Customers redeem their
            points in Club; a scanned card identifies the member.
          </Text>
        </>
      ) : null}
      {message ? <Notice message={message} /> : null}
    </Disclosure>
  );
}
function ProgramEditor() {
  const { customer } = useAuth();
  const query = useQuery({
    queryKey: ["loyalty-program-admin", customer?.id],
    queryFn: () =>
      api.get<Program>("/v1/admin/loyalty-program", { auth: true }),
  });
  const [draft, setDraft] = useState<Program>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const data = draft ?? query.data;
  if (query.isPending) return <Feedback loading />;
  if (query.isError || !data) return <Feedback error={query.error} />;
  return (
    <Disclosure title="Loyalty rules and happy hour">
      {(
        [
          ["automatic_birthdays", "Automatic birthday points"],
          ["reminders", "Loyalty reminders"],
          ["stamps_enabled", "Optional stamp cards"],
        ] as const
      ).map(([key, label]) => (
        <Button
          key={key}
          label={`${label}: ${data[key] ? "on" : "off"}`}
          variant="outline"
          onPress={() => setDraft({ ...data, [key]: !data[key] })}
        />
      ))}
      {(
        [
          ["referral_points", "Referral reward points"],
          ["referral_minimum_kes", "Referral minimum spend (KES)"],
          ["referral_annual_limit", "Referral annual limit"],
          ["stamps_target", "Stamps per card"],
          [
            "stamp_minimum_kes",
            "Minimum qualifying purchase for a stamp (KES)",
          ],
          ["stamp_reward_minor", "Stamp reward value (cents)"],
        ] as const
      ).map(([key, label]) => (
        <Input
          key={key}
          label={label}
          value={String(data[key])}
          keyboardType="numeric"
          onChangeText={(v) => setDraft({ ...data, [key]: Number(v) })}
        />
      ))}
      <DurationField
        label="Inactive after"
        unit="days"
        minimum={7}
        maximum={365}
        value={data.inactive_days}
        onChange={(inactive_days) => setDraft({ ...data, inactive_days })}
      />
      <DurationField
        label="Between reminders"
        unit="days"
        minimum={7}
        maximum={90}
        value={data.reminder_cooldown_days}
        onChange={(reminder_cooldown_days) =>
          setDraft({ ...data, reminder_cooldown_days })
        }
      />
      <Input
        label="Stamp reward product ID (optional)"
        value={
          data.stamp_reward_product_id
            ? String(data.stamp_reward_product_id)
            : ""
        }
        keyboardType="numeric"
        onChangeText={(v) =>
          setDraft({ ...data, stamp_reward_product_id: v ? Number(v) : null })
        }
      />
      <Input
        label="Free birthday cake product ID (optional)"
        value={
          data.birthday_reward_product_id
            ? String(data.birthday_reward_product_id)
            : ""
        }
        keyboardType="numeric"
        onChangeText={(v) =>
          setDraft({
            ...data,
            birthday_reward_product_id: v ? Number(v) : null,
          })
        }
      />
      <Text>
        One stamp per qualifying purchase. A completed card issues a coupon.
        Reward value and product restrictions apply at checkout.
      </Text>
      {data.bonus_windows.map((window, i) => (
        <View key={i} style={{ gap: 8 }}>
          <Input
            label="Happy-hour name"
            value={window.name}
            onChangeText={(name) =>
              setDraft({
                ...data,
                bonus_windows: data.bonus_windows.map((w, j) =>
                  j === i ? { ...w, name } : w,
                ),
              })
            }
          />
          {(["starts_at", "ends_at"] as const).map((key) => (
            <CampaignDateField
              key={key}
              label={key === "starts_at" ? "Starts" : "Ends"}
              value={window[key]}
              onChange={(value) =>
                setDraft({
                  ...data,
                  bonus_windows: data.bonus_windows.map((w, j) =>
                    j === i ? { ...w, [key]: value } : w,
                  ),
                })
              }
            />
          ))}
          <Input
            label="Points multiplier (2–5)"
            value={String(window.multiplier)}
            keyboardType="numeric"
            onChangeText={(v) =>
              setDraft({
                ...data,
                bonus_windows: data.bonus_windows.map((w, j) =>
                  j === i ? { ...w, multiplier: Number(v) } : w,
                ),
              })
            }
          />
          <Button
            label="Remove window"
            variant="outline"
            onPress={() =>
              setDraft({
                ...data,
                bonus_windows: data.bonus_windows.filter((_, j) => j !== i),
              })
            }
          />
        </View>
      ))}
      <Button
        label="Add double-points window"
        variant="outline"
        onPress={() =>
          setDraft({
            ...data,
            bonus_windows: [
              ...data.bonus_windows,
              {
                name: "Double points",
                starts_at: new Date().toISOString(),
                ends_at: new Date(Date.now() + 7200000).toISOString(),
                multiplier: 2,
              },
            ],
          })
        }
      />
      <Button
        label="Save loyalty rules"
        loading={busy}
        onPress={() =>
          void (async () => {
            setBusy(true);
            setMessage("");
            try {
              await api.put("/v1/admin/loyalty-program", data, { auth: true });
              setDraft(undefined);
              await query.refetch();
              setMessage("Loyalty rules saved.");
            } catch (e) {
              setMessage((e as Error).message);
            } finally {
              setBusy(false);
            }
          })()
        }
      />
      {message ? <Notice message={message} /> : null}
    </Disclosure>
  );
}
function EmployeeEnrollment() {
  const cache = useQueryClient();
  const [customerId, setCustomer] = useState("");
  const [employeeId, setEmployee] = useState("");
  const [active, setActive] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Disclosure title="Verify employee benefit eligibility">
      <Input
        label="Account ID (use member lookup above)"
        value={customerId}
        onChangeText={setCustomer}
        autoCapitalize="none"
      />
      <Input
        label="Verified employee ID"
        value={employeeId}
        onChangeText={setEmployee}
        autoCapitalize="none"
      />
      <Button
        label={active ? "Benefit active" : "Benefit disabled"}
        variant="outline"
        onPress={() => setActive((v) => !v)}
      />
      <Text>
        Five individual cakes at 25% each calendar year, then 10%. Verify the
        employee record before enabling. Re-enabling retains usage.
      </Text>
      <Button
        label="Save employee eligibility"
        loading={busy}
        disabled={!customerId || !employeeId}
        onPress={() =>
          void (async () => {
            setBusy(true);
            try {
              await api.put(
                `/v1/admin/staff-benefits/${encodeURIComponent(customerId)}`,
                { employee_id: employeeId, active },
                { auth: true },
              );
              await Promise.all(
                ["staff-overview", "staff-records", "club-extras"].map((key) =>
                  cache.invalidateQueries({ queryKey: [key] }),
                ),
              );
              setMessage("Employee eligibility saved.");
            } catch (e) {
              setMessage((e as Error).message);
            } finally {
              setBusy(false);
            }
          })()
        }
      />
      {message ? <Notice message={message} /> : null}
    </Disclosure>
  );
}
