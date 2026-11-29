import type { SVGProps } from "react";

/** Spotly's S: dark ink on a light, permanent surface in both products. */
export function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" {...props}>
      <rect x="0" y="0" width="32" height="32" rx="9" fill="#FBF6F2" />
      <path
        d="M21.17 9.33C17.92 6.08 12.33 6.5 10.83 9.42C8.92 12.08 10.67 14.33 15.5 15.83C21.67 17.67 22.67 20.5 20.08 23.58C16.83 27.17 10.25 25.67 9 22.92"
        fill="none" stroke="#34242E" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}
