import {
  CalendarPicker,
  type CalendarProps,
} from "@/components/ui/CalendarPicker";
export type OrderDateProps = CalendarProps;
export function OrderDateField(props: OrderDateProps) {
  return <CalendarPicker {...props} />;
}
