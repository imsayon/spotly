import WelcomeScreen from "../src/features/welcome/WelcomeScreen";
import BusinessHomeScreen from "../src/features/business/BusinessHomeScreen";
import { businessApp } from "../src/lib/variant";

export default function Home() {
  return businessApp ? <BusinessHomeScreen /> : <WelcomeScreen />;
}
