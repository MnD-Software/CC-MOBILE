import { useState } from "react";
import { View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Commerce";
import { useTheme } from "@/theme/ThemeProvider";
import type { StaffBenefit } from "./contracts";

export function Allowance({ benefit: b }: { benefit: StaffBenefit }) {
  const { colors } = useTheme();
  if (!b.eligible)
    return (
      <Text style={{ color: colors.muted, fontSize: 12 }}>
        {b.source === "none"
          ? "Employee verification needed"
          : "Staff benefit paused"}
      </Text>
    );
  return (
    <View style={{ gap: 6, flexGrow: 1 }}>
      <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "800" }}>
        {b.remaining_25
          ? b.remaining_25 +
            " of " +
            b.annual_allowance +
            " cakes left at " +
            b.initial_percent +
            "% off"
          : b.ongoing_percent + "% off every cake"}
      </Text>
      <View
        accessible={false}
        style={{ flexDirection: "row", gap: 4, maxWidth: 195 }}
      >
        {Array.from({ length: b.annual_allowance }, (_, i) => (
          <View
            key={i}
            style={{
              height: 5,
              flex: 1,
              borderRadius: 4,
              backgroundColor:
                i < b.remaining_25 ? colors.success : colors.border,
            }}
          />
        ))}
      </View>
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>
        {b.remaining_25 ? b.ongoing_percent + "% off after that · " : ""}Resets
        1 Jan {b.year + 1}
      </Text>
    </View>
  );
}

export function TeamBenefit({
  id,
  benefit: b,
}: {
  id: string;
  benefit: StaffBenefit;
}) {
  const cache = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [employee, setEmployee] = useState(b.employee_id ?? "");
  const [active, setActive] = useState(b.eligible || b.source === "none");
  const save = useMutation({
    mutationFn: () =>
      api.put(
        "/v1/admin/staff-benefits/" + encodeURIComponent(id),
        { employee_id: employee.trim() || undefined, active },
        { auth: true },
      ),
    onSuccess: async () => {
      await Promise.all(
        ["staff-overview", "staff-records", "club-extras"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
      setEditing(false);
    },
  });
  return (
    <View style={{ gap: 9 }}>
      <Allowance benefit={b} />
      {editing ? (
        <>
          <Input
            label={
              b.source === "none"
                ? "Verified employee ID"
                : "Employee ID (optional for internal staff)"
            }
            autoCapitalize="none"
            value={employee}
            onChangeText={setEmployee}
          />
          <Button
            variant="outline"
            size="sm"
            label={active ? "Active · tap to pause" : "Paused · tap to resume"}
            onPress={() => setActive(!active)}
          />
          {save.isError ? <Notice error message={save.error.message} /> : null}
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Button
              size="sm"
              label="Save benefit"
              loading={save.isPending}
              disabled={b.source === "none" && !employee.trim()}
              onPress={() => save.mutate()}
            />
            <Button
              variant="ghost"
              size="sm"
              label="Cancel"
              disabled={save.isPending}
              onPress={() => setEditing(false)}
            />
          </View>
        </>
      ) : (
        <Button
          size="sm"
          variant="outline"
          label="Manage benefit"
          onPress={() => {
            setEmployee(b.employee_id ?? "");
            setActive(b.eligible || b.source === "none");
            save.reset();
            setEditing(true);
          }}
        />
      )}
    </View>
  );
}
