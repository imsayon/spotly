import type { SVGProps } from "react";
/** Spotly's pass motif: a place, a person, a clear next step. */
export function BrandMark(props: SVGProps<SVGSVGElement>) {
  return <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
    <rect x="3" y="3" width="26" height="26" rx="8" stroke="currentColor" strokeWidth="2.1" />
    <circle cx="11" cy="12.5" r="2.15" fill="currentColor" />
    <path d="M17.2 12.5h5M10.2 21.3h11.6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
  </svg>;
}
