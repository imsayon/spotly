import { Redirect } from "expo-router";
import { businessApp } from "../src/lib/variant";
import BusinessManagementScreen from "../src/features/business/BusinessManagementScreen";
export default function BusinessManage() { return businessApp ? <BusinessManagementScreen /> : <Redirect href="/discover" />; }
