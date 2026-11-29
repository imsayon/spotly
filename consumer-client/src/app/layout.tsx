import type { Metadata } from "next";
import "./globals.css";
import "../../../packages/ui/src/fonts.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export const metadata: Metadata = {
  title: "Spotly Consumer",
  description:
    "Find a local business, request a spot, and follow your confirmed queue state.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-spotly-role="consumer" data-theme="light">
      <body className="spotly-app">
        <ErrorBoundary>
          <AuthProvider>{children}</AuthProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
