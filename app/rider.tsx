import { Redirect } from "expo-router";
import { odooRiderEnabled } from "@/features/logistics/odoo-rider-api";
import { RiderScreen } from "@/features/logistics/RiderScreen";
export default function Rider() {
  return odooRiderEnabled ? <Redirect href="/odoo-rider" /> : <RiderScreen />;
}
