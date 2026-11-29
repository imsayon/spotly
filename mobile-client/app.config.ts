import type { ExpoConfig } from "expo/config";

const variant = process.env.SPOTLY_APP_VARIANT ?? "consumer";
const runtimeVariant = process.env.EXPO_PUBLIC_SPOTLY_VARIANT ?? "consumer";
if (!["consumer", "business"].includes(variant) || runtimeVariant !== variant) {
  throw new Error("SPOTLY_APP_VARIANT and EXPO_PUBLIC_SPOTLY_VARIANT must both select the same consumer or business app.");
}
const business = variant === "business";
const config: ExpoConfig = {
  name: business ? "Spotly Business" : "Spotly",
  slug: business ? "spotly-business" : "spotly",
  version: "1.2.0",
  scheme: business ? "com.pingfloyd.spotly.business" : "com.pingfloyd.spotly",
  icon: business ? "./assets/spotly-business-icon.png" : "./assets/spotly-app-icon.png",
  platforms: ["android", "ios"],
  orientation: "portrait",
  android: {
    package: business ? "com.pingfloyd.spotly.business" : "com.pingfloyd.spotly",
    versionCode: business ? 1 : 7,
    blockedPermissions: business ? ["android.permission.RECORD_AUDIO"] : ["android.permission.CAMERA", "android.permission.RECORD_AUDIO"],
    adaptiveIcon: {
      foregroundImage: business ? "./assets/spotly-business-adaptive-icon.png" : "./assets/spotly-adaptive-icon.png",
      backgroundColor: business ? "#F2F2EC" : "#F8F2EC",
    },
  },
  extra: { spotlyVariant: business ? "business" : "consumer" },
  plugins: [
    "expo-router",
    ["expo-splash-screen", {
      image: business ? "./assets/spotly-business-icon.png" : "./assets/spotly-app-icon.png",
      imageWidth: 160,
      backgroundColor: business ? "#F2F3ED" : "#FBF6F2",
    }],
    ["expo-font", { android: { fonts: [
      { fontFamily: "DM Sans", fontDefinitions: [400, 500, 600, 700].map(weight => ({ path: `../packages/ui/assets/fonts/DMSans-${weight}.ttf`, weight })) },
      { fontFamily: "Manrope", fontDefinitions: [400, 500, 600, 700].map(weight => ({ path: `../packages/ui/assets/fonts/Manrope-${weight}.ttf`, weight })) },
    ] } }],
    ["expo-camera", { cameraPermission: "Allow Spotly Business to scan your customers' one-time queue QR codes.", barcodeScannerEnabled: true, recordAudioAndroid: false }],
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "Allow Spotly to find nearby outlets while you use the app.",
      },
    ],
    "./plugins/with-android-release-signing.js",
  ],
};

export default config;
