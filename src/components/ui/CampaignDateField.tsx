import { CalendarPicker, type CalendarProps } from "./CalendarPicker";
export type CampaignDateProps = CalendarProps;
export function CampaignDateField(props: CampaignDateProps) {
  return <CalendarPicker {...props} withTime />;
}
