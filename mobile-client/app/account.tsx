import { Redirect } from "expo-router";
import { businessApp } from "../src/lib/variant";
import AccountScreen from "../src/features/account/AccountScreen";
export default function Account() { return businessApp ? <Redirect href="/business-manage" /> : <AccountScreen />; }
