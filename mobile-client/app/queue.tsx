import { Redirect } from "expo-router";
import { businessApp } from "../src/lib/variant";
import QueueScreen from "../src/features/queue/QueueScreen";

export default function QueueScreenRoute() {
  return businessApp ? <Redirect href="/business" /> : <QueueScreen />;
}
