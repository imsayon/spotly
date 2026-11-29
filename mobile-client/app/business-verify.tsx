import BusinessVerificationScreen from "../src/features/business/BusinessVerificationScreen";
import { businessApp } from "../src/lib/variant";
import { Redirect } from "expo-router";
export default function BusinessVerifyRoute() {
  return businessApp ? <BusinessVerificationScreen /> : <Redirect href="/" />;
}
