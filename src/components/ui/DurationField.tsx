import { useState } from "react";
import { Button } from "./Button";
import { BottomSheet } from "./BottomSheet";
import { NumberWheel } from "./NumberWheel";

type Props = {
  label: string;
  unit: "minutes" | "hours" | "days";
  value: number | null;
  minimum: number;
  maximum: number;
  onChange: (value: number) => void;
  onClear?: () => void;
};

export function DurationField({
  label,
  unit,
  value,
  minimum,
  maximum,
  onChange,
  onClear,
}: Props) {
  const [draft, setDraft] = useState<number | null>(null);
  const text =
    value === null
      ? "Choose"
      : value === 0 && unit === "hours"
        ? "Ready now"
        : value + " " + (value === 1 ? unit.slice(0, -1) : unit);
  return (
    <>
      <Button
        variant="outline"
        label={label + " \u00b7 " + text}
        onPress={() => setDraft(value ?? minimum)}
      />
      {draft !== null ? (
        <BottomSheet
          visible
          title={label + " (" + unit + ")"}
          onClose={() => setDraft(null)}
          footer={
            <Button
              label="Done"
              onPress={() => {
                onChange(draft);
                setDraft(null);
              }}
            />
          }
        >
          <NumberWheel
            minimum={minimum}
            maximum={maximum}
            value={draft}
            onChange={setDraft}
            label={label}
          />
          {onClear ? (
            <Button
              label="Clear"
              variant="ghost"
              onPress={() => {
                onClear();
                setDraft(null);
              }}
            />
          ) : null}
        </BottomSheet>
      ) : null}
    </>
  );
}
