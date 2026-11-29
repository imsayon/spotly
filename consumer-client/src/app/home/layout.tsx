"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { animate, BrandMark, Ic, motionEnabled, ToastContainer, useToasts } from "@spotly/ui";
import { useAuthStore } from "@/store/auth.store";
import { useQueueStore } from "@/store/queue.store";
import { env } from "@/lib/env";

const nav = [
  { href: "/home", label: "Discover", icon: Ic.Search },
  { href: "/home/queue", label: "Your turn", icon: Ic.Clock },
  { href: "/home/favorites", label: "Saved", icon: Ic.Heart },
  { href: "/home/profile", label: "Account", icon: Ic.User },
];

export default function ConsumerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, identityError, signOut } = useAuthStore();
  const { toasts, add } = useToasts();
  const myEntry = useQueueStore((state) => state.myEntry);
  const fetchActiveEntry = useQueueStore((state) => state.fetchActiveEntry);
  const clearActive = useQueueStore((state) => state.clearActive);
  const contentRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (user) void fetchActiveEntry();
    else clearActive();
  }, [clearActive, fetchActiveEntry, user]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content || !motionEnabled()) return;
    const animation = animate(content, {
      opacity: [0, 1],
      translateY: [10, 0],
      duration: 360,
      ease: "out(3)",
    });
    return () => {
      animation.revert();
    };
  }, [pathname]);

  const firstName =
    profile?.name?.split(" ")[0] || user?.email?.split("@")[0] || "there";
  const isActive = (href: string) =>
    href === "/home" ? pathname === "/home" : pathname.startsWith(href);
  const footerVariant = pathname.includes("/queue")
    ? "queue"
    : pathname.includes("/favorites")
      ? "saved"
      : pathname.includes("/profile")
        ? "account"
        : "discover";
  const footerCopy = {
    discover: ["Find your next local stop", "A clearer route to the places you already need."],
    queue: ["Your turn, without the guesswork", "Keep moving until the counter calls you in."],
    saved: ["Keep the places that fit", "Good local habits are worth returning to."],
    account: ["Your details, on your terms", "A useful account stays quiet until you need it."],
  }[footerVariant];

  const handleSignOut = async () => {
    add("Signing out…", "info");
    try {
      await signOut();
    } catch {
      add("Sign out failed. Please try again.", "error");
    }
  };

  return (
    <div className="consumer-redesign-shell">
      <header className="consumer-redesign-header">
        <Link
          className="consumer-redesign-brand"
          href="/"
          aria-label="Spotly home"
        >
          <span className="consumer-redesign-mark">
            <BrandMark />
          </span>
          <span>spotly.</span>
        </Link>
        <nav className="consumer-redesign-nav" aria-label="Consumer navigation">
          {nav.map(({ href, label }) => (
            <Link
              key={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={isActive(href) ? "is-active" : ""}
              href={href}
            >
              {label}
              {href === "/home/queue" && myEntry ? (
                <span
                  aria-label="Active queue"
                  style={{ marginLeft: 6, color: "var(--success)" }}
                >
                  ●
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="consumer-redesign-actions">
          <a className="consumer-button quiet spotly-business-link" href={env.NEXT_PUBLIC_MERCHANT_URL} aria-label="Visit Spotly for businesses">For businesses <Ic.Arrow size={14} /></a>
          <span className="consumer-kicker" aria-live="polite">
            {firstName}
          </span>
          <button
            className="consumer-redesign-account"
            onClick={() => router.push("/home/profile")}
            aria-label="Open account"
          >
            {firstName[0]?.toUpperCase()}
          </button>
          {user ? (
            <button className="consumer-button quiet" onClick={handleSignOut}>
              Sign out
            </button>
          ) : (
            <Link className="consumer-button quiet" href="/auth/sign-in">
              Sign in
            </Link>
          )}
        </div>
      </header>
      <main ref={contentRef} className="consumer-redesign-content">
        {identityError ? (
          <div role="alert" className="consumer-inline-error">
            {identityError}{" "}
            <button
              className="consumer-button quiet"
              onClick={() => window.location.reload()}
            >
              Retry account
            </button>
          </div>
        ) : null}
        {children}
        <footer className={`workspace-footer workspace-footer-${footerVariant}`}>
          <div>
            <span className="workspace-footer-kicker">
              {footerCopy[0]}
            </span>
            <p>{footerCopy[1]}</p>
          </div>
                  <a className="spotly-footer-business" href={env.NEXT_PUBLIC_MERCHANT_URL}>Spotly for businesses <Ic.Arrow size={15} /></a>
        </footer>
      </main>
      <nav
        className="consumer-redesign-mobile-nav"
        aria-label="Mobile navigation"
      >
        {nav.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={isActive(href) ? "is-active" : ""}
            href={href}
          >
            <Icon size={18} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
      <ToastContainer toasts={toasts} />
    </div>
  );
}
