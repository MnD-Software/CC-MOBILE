import { useState } from "react";
import { Platform, View } from "react-native";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import type { OrderDateProps } from "./OrderDateField";
import { useTheme } from "@/theme/ThemeProvider";
const calendarDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export function OrderDateField({
  label,
  value,
  onChange,
  clearable,
  minimumDate,
}: OrderDateProps) {
  const { colors, isDark } = useTheme();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(new Date());
  const selected = value
    ? new Date(value + "T12:00:00")
    : (minimumDate ?? new Date());
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
      <Button
        variant="outline"
        label={`${label}: ${value ? selected.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "Choose date"}`}
        style={{ paddingHorizontal: 8 }}
        onPress={() => {
          if (Platform.OS === "android")
            DateTimePickerAndroid.open({
              minimumDate,
              value:
                minimumDate && selected < minimumDate ? minimumDate : selected,
              mode: "date",
              onChange: (event, date) => {
                if (event.type === "set" && date) onChange(calendarDate(date));
              },
            });
          else {
            setDraft(
              minimumDate && selected < minimumDate ? minimumDate : selected,
            );
            setOpen(true);
          }
        }}
      />
      {clearable && value ? (
        <Button
          variant="ghost"
          size="sm"
          label="Clear date"
          onPress={() => onChange("")}
        />
      ) : null}
      {open ? (
        <BottomSheet
          visible
          title={label}
          onClose={() => setOpen(false)}
          footer={
            <Button
              label="Use date"
              onPress={() => {
                onChange(calendarDate(draft));
                setOpen(false);
              }}
            />
          }
        >
          <DateTimePicker
            value={draft}
            minimumDate={minimumDate}
            mode="date"
            display="spinner"
            themeVariant={isDark ? "dark" : "light"}
            textColor={colors.ink}
            accentColor={colors.brandStrong}
            style={{ width: "100%", height: 216 }}
            onChange={(_, date) => {
              if (date) setDraft(date);
            }}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
}
