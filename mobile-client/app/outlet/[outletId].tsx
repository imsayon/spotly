import { Redirect } from "expo-router";
import { businessApp } from "../../src/lib/variant";
import OutletScreen from "../../src/features/outlet/OutletScreen";

export default function OutletScreenRoute() {
  return businessApp ? <Redirect href="/business" /> : <OutletScreen />;
}
