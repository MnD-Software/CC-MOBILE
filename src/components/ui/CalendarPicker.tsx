import { createElement, useState } from "react";
import { View, Pressable } from "react-native";
import { Text } from "./Typography";
import { Button } from "./Button";
import { BottomSheet } from "./BottomSheet";
import { useTheme } from "@/theme/ThemeProvider";
import { calendarParts, calendarValue, moveMonth } from "./calendar-value";

export type CalendarProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  clearable?: boolean;
  minimumDate?: Date;
};

// Web uses a calendar and discrete time options. Phones resolve the native wrappers.
export function CalendarPicker({
  label,
  value,
  onChange,
  clearable,
  minimumDate,
  withTime = false,
}: CalendarProps & { withTime?: boolean }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => calendarParts(value, withTime));
  const date = new Date(Date.UTC(draft.year, draft.month, 1));
  const count = new Date(Date.UTC(draft.year, draft.month + 1, 0)).getUTCDate();
  const timeSelect = (part: "hour" | "minute", length: number) =>
    createElement(
      "select",
      {
        "aria-label": label + " " + part,
        value: draft[part],
        onChange: (event: { target: { value: string } }) =>
          setDraft({ ...draft, [part]: Number(event.target.value) }),
        style: {
          flex: 1,
          minHeight: 46,
          fontSize: 16,
          padding: 8,
          borderRadius: 10,
          border: "1px solid " + colors.border,
          color: colors.ink,
          background: colors.surface,
        },
      },
      Array.from({ length }, (_, i) =>
        createElement(
          "option",
          { key: i, value: i },
          String(i).padStart(2, "0"),
        ),
      ),
    );
  const format = (date: Date) =>
    date.toLocaleDateString("en-KE", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    });
  const display = value
    ? new Date(withTime ? value : value + "T12:00:00Z")
    : null;
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
      <Button
        variant="outline"
        label={
          label +
          " \u00b7 " +
          (display && Number.isFinite(display.getTime())
            ? display.toLocaleString("en-KE", {
                timeZone: "Africa/Nairobi",
                day: "numeric",
                month: "short",
                year: "numeric",
                ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
              })
            : "Choose date")
        }
        onPress={() => {
          const initial =
            minimumDate && (!display || display < minimumDate)
              ? minimumDate.toISOString()
              : value;
          setDraft(calendarParts(initial, withTime));
          setOpen(true);
        }}
      />
      {open ? (
        <BottomSheet
          visible
          title={label}
          onClose={() => setOpen(false)}
          footer={
            <Button
              label="Done"
              disabled={
                !!minimumDate &&
                Date.parse(calendarValue(draft, withTime)) <
                  minimumDate.getTime()
              }
              onPress={() => {
                onChange(calendarValue(draft, withTime));
                setOpen(false);
              }}
            />
          }
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Button
              label="&#8249;"
              accessibilityLabel="Previous month"
              variant="ghost"
              onPress={() => setDraft(moveMonth(draft, -1))}
            />
            <Text style={{ color: colors.ink, fontWeight: "700" }}>
              {format(date)}
            </Text>
            <Button
              label="&#8250;"
              accessibilityLabel="Next month"
              variant="ghost"
              onPress={() => setDraft(moveMonth(draft, 1))}
            />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <Text
                key={d}
                style={{
                  width: "14.28%",
                  textAlign: "center",
                  color: colors.muted,
                }}
              >
                {d}
              </Text>
            ))}
            {Array.from({ length: date.getUTCDay() }, (_, i) => (
              <View key={"gap" + i} style={{ width: "14.28%" }} />
            ))}
            {Array.from({ length: count }, (_, i) => i + 1).map((day) => {
              const disabled =
                !!minimumDate &&
                Date.parse(
                  calendarValue(
                    { ...draft, day, hour: 23, minute: 59 },
                    withTime,
                  ),
                ) < minimumDate.getTime();
              return (
                <Pressable
                  key={day}
                  accessibilityRole="radio"
                  disabled={disabled}
                  accessibilityLabel={day + " " + format(date)}
                  accessibilityState={{ selected: day === draft.day }}
                  onPress={() => setDraft({ ...draft, day })}
                  style={{
                    width: "14.28%",
                    minHeight: 44,
                    opacity: disabled ? 0.32 : 1,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 14,
                    backgroundColor:
                      day === draft.day ? colors.action : "transparent",
                  }}
                >
                  <Text
                    style={{
                      color: day === draft.day ? "#FFFFFF" : colors.ink,
                    }}
                  >
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {withTime ? (
            <View
              style={{ flexDirection: "row", gap: 10, alignItems: "center" }}
            >
              {timeSelect("hour", 24)}
              <Text style={{ color: colors.ink }}>:</Text>
              {timeSelect("minute", 60)}
              <Text style={{ color: colors.muted }}>EAT</Text>
            </View>
          ) : null}
          {clearable && value ? (
            <Button
              variant="ghost"
              label="Clear date"
              onPress={() => {
                onChange("");
                setOpen(false);
              }}
            />
          ) : null}
        </BottomSheet>
      ) : null}
    </View>
  );
}
