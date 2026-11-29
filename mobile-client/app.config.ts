import type { ExpoConfig } from "expo/config";

const business = process.env.SPOTLY_APP_VARIANT === "business";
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
    adaptiveIcon: {
      foregroundImage: business ? "./assets/spotly-business-icon.png" : "./assets/spotly-adaptive-icon.png",
      backgroundColor: business ? "#F2F2EC" : "#F8F2EC",
    },
  },
  extra: { spotlyVariant: business ? "business" : "consumer" },
  plugins: [
    "expo-router",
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
