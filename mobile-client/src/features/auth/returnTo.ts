import { businessApp } from "../../lib/variant";
export function safeReturnTo(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return businessApp ? "/business" : "/";
  try {
    const url = new URL(value, "https://spotly.invalid");
    if (url.origin !== "https://spotly.invalid") return "/";
    if (url.pathname === "/" || (businessApp && url.pathname === "/business") || (!businessApp && url.pathname === "/discover") || (!businessApp && url.pathname === "/queue") || (!businessApp && /^\/outlet\/[A-Za-z0-9-]+$/.test(url.pathname))) {
      return `${url.pathname}${url.search}${url.hash}`;
    }
  } catch {
    return "/";
  }
  return "/";
}
