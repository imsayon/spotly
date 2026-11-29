import { Redirect } from "expo-router";
import { businessApp } from "../src/lib/variant";
import DiscoveryScreen from "../src/features/discovery/DiscoveryScreen";

export default function DiscoveryScreenRoute() {
  return businessApp ? <Redirect href="/business" /> : <DiscoveryScreen />;
}
