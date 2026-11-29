import DiscoveryScreen from "../src/features/discovery/DiscoveryScreen";
import BusinessHomeScreen from "../src/features/business/BusinessHomeScreen";
import { businessApp } from "../src/lib/variant";

export default function Home() {
  return businessApp ? <BusinessHomeScreen /> : <DiscoveryScreen />;
}
