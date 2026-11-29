import type { SVGProps } from "react";

/** The original two-leaf mark, in dark ink on its permanent light tile. */
export function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" color="#34242E" aria-hidden="true" {...props}>
      <rect width="32" height="32" rx="9" fill="#FBF6F2" />
      <g transform="translate(5.5 4) scale(.75)" fill="currentColor">
        <path d="M25 2H15C8.4 2 4 6.5 4 12c0 3.4 1.8 5.5 4.7 6.8L25 2Z" />
        <path d="M3 30h10c6.6 0 11-4.5 11-10 0-3.4-1.8-5.5-4.7-6.8L3 30Z" />
      </g>
    </svg>
  );
}
