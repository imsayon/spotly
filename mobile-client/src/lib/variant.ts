/**
 * Build-time identity. Two independently installable Android packages share
 * transport/auth primitives but NEVER share an application ID or auth redirect.
 */
export const businessApp = process.env.EXPO_PUBLIC_SPOTLY_VARIANT === "business";
export const applicationName = businessApp ? "Spotly Business" : "Spotly";
export const appScheme = businessApp ? "com.pingfloyd.spotly.business" : "com.pingfloyd.spotly";
