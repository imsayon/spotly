import BusinessHomeScreen from "../src/features/business/BusinessHomeScreen";
import { businessApp } from "../src/lib/variant";
import { Redirect } from "expo-router";
export default function BusinessRoute() {
  return businessApp ? <BusinessHomeScreen /> : <Redirect href="/" />;
}
