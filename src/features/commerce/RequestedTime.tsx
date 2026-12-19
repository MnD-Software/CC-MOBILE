import { useEffect, useState } from "react";
import { View } from "react-native";
import { CampaignDateField } from "@/components/ui/CampaignDateField";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import {
  firstRequestTime,
  requestTimeLabel,
  validRequestTime,
} from "./preparation";

export function RequestedTime({
  label,
  value,
  onChange,
  custom = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  custom?: boolean;
}) {
  const { colors } = useTheme();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const earliest = firstRequestTime(custom, now);
  const invalid = !!value && !validRequestTime(value, custom, now);
  return (
    <View style={{ gap: 6 }}>
      <CampaignDateField
        label={label}
        value={value}
        minimumDate={earliest}
        onChange={(next) => {
          setNow(Date.now());
          onChange(next);
        }}
      />
      <Text
        accessibilityLiveRegion="polite"
        style={{
          color: invalid ? colors.error : colors.muted,
          fontSize: 12,
          lineHeight: 17,
        }}
      >
        {invalid
          ? "Choose " + requestTimeLabel(earliest) + " or later."
          : custom
            ? "Allow 24 hours for preparation. Earliest request · " +
              requestTimeLabel(earliest)
            : "Optional · Nairobi time. We’ll confirm availability."}
      </Text>
      {!custom && value ? (
        <Button
          size="sm"
          variant="ghost"
          label="Clear time"
          onPress={() => onChange("")}
        />
      ) : null}
    </View>
  );
}
