"use client";

import { useState } from "react";

type VisitStage = "pending" | "waiting" | "called" | "served" | "missed";
type StockState = "available" | "reserved-online" | "sold-counter" | "offline";

const copy: Record<VisitStage, { label: string; title: string; detail: string; merchant: string }> = {
  pending: {
    label: "01 / Requested",
    title: "Awaiting acceptance",
    detail: "The business has your request. This is not a confirmed spot yet.",
    merchant: "One request needs a decision.",
  },
  waiting: {
    label: "02 / Accepted",
    title: "Your spot is confirmed",
    detail: "Keep this ticket open. The business will call your number when it's your turn.",
    merchant: "Token 045 is now in the confirmed queue.",
  },
  called: {
    label: "03 / Called",
    title: "It's your turn",
    detail: "Please head to the counter and present your verification code.",
    merchant: "Token 045 is at the counter. Verify before completing the visit.",
  },
  served: {
    label: "04 / Completed",
    title: "Visit complete",
    detail: "Your visit is finished. Thanks for stopping by.",
    merchant: "This visit has been completed.",
  },
  missed: {
    label: "04 / Missed",
    title: "Your call was missed",
    detail: "This visit is no longer active. Contact the business if you need another opportunity.",
    merchant: "The customer missed their call.",
  },
};

export default function UnifiedVisitStory() {
  const [stage, setStage] = useState<VisitStage>("pending");
  const [verified, setVerified] = useState(false);
  const [stock, setStock] = useState<StockState>("available");
  const current = copy[stage];

  function resetVisit() {
    setStage("pending");
    setVerified(false);
  }

  const stockStatus: Record<StockState, { heading: string; detail: string }> = {
    available: { heading: "One item remains", detail: "Both channels see one available item. Try either claim." },
    "reserved-online": { heading: "Reserved online", detail: "The online claim took the remaining unit. A counter sale must be refused." },
    "sold-counter": { heading: "Sold at the counter", detail: "The counter completed the allocation. An online claim must be refused." },
    offline: { heading: "Availability not confirmed", detail: "When the counter disconnects, the system cannot promise the same stock without reconciliation." },
  };

  function allocate(channel: "online" | "counter") {
    if (stock !== "available") return;
    setStock(channel === "online" ? "reserved-online" : "sold-counter");
  }

  return (
    <>
      <section className="spotly-connected-section" id="connected-experience" aria-labelledby="spotly-connected-title">
        <div className="spotly-connected-header">
          <div>
            <span className="spotly-experience-eyebrow">THE CONNECTED VISIT / AN INTERACTIVE EXAMPLE</span>
            <h2 id="spotly-connected-title">One request. <span>The same answer.</span></h2>
          </div>
          <p>What the customer sees and what the business manages should never tell two different stories. Run one visit across both views.</p>
        </div>

        <div className="spotly-connected-board">
          <div className="spotly-visitor-preview">
            <div className="spotly-preview-topline"><span>CUSTOMER / THE DIGITAL PASS</span><span>EXAMPLE · NO REAL REQUEST</span></div>
            <div className="spotly-visitor-name">Corner House <span>· sample outlet</span></div>
            <div className="spotly-visitor-number"><small>YOUR TOKEN</small><strong>045</strong></div>
            <div className="spotly-visitor-state" aria-live="polite">
              <small>{current.label}</small>
              <h3>{current.title}</h3>
              <p>{current.detail}</p>
              {stage === "called" && verified && <span className="spotly-verified-flag">Verification demonstrated</span>}
            </div>
            <div className="spotly-pass-stages" aria-label="Visit progression">
              {(["pending", "waiting", "called", "served"] as const).map((name, index) => (
                <span key={name} className={["pending", "waiting", "called", "served"].indexOf(stage) >= index ? "is-complete" : ""} />
              ))}
            </div>
          </div>

          <div className="spotly-bridge-graphic" aria-hidden="true">
            <span>ONE SHARED STATUS</span>
            <svg viewBox="0 0 130 250" preserveAspectRatio="none">
              <path d="M0 125 C30 125 34 125 65 125 S94 125 130 125" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="5 8"/>
              <circle cx="65" cy="125" r="21" fill="currentColor" opacity=".14" />
              <circle cx="65" cy="125" r="6" fill="currentColor" />
            </svg>
            <small>Synced in this example</small>
          </div>

          <div className="spotly-operator-preview">
            <div className="spotly-preview-topline"><span>BUSINESS / OPERATIONS LEDGER</span><span>SAMPLE WORKSPACE</span></div>
            <div className="spotly-operator-title">The next useful action.</div>
            <div className="spotly-operator-token"><span>045</span><div><small>Corner House / Main outlet</small><strong>{current.title}</strong></div></div>
            <p className="spotly-operator-message" aria-live="polite">{current.merchant}</p>
            <div className="spotly-operator-actions">
              {stage === "pending" && <button type="button" className="spotly-action-primary" onClick={() => setStage("waiting")}>Accept request</button>}
              {stage === "waiting" && <button type="button" className="spotly-action-primary" onClick={() => setStage("called")}>Call token 045</button>}
              {stage === "called" && <>
                <button type="button" className="spotly-action-primary" disabled={verified} onClick={() => setVerified(true)}>{verified ? "Verified" : "Simulate verification"}</button>
                <button type="button" className="spotly-action-secondary" disabled={!verified} onClick={() => setStage("served")}>Mark served</button>
                <button type="button" className="spotly-action-secondary" onClick={() => {setVerified(false);setStage("missed")}}>Mark missed</button>
              </>}
              {(stage === "served" || stage === "missed") && <button type="button" className="spotly-action-primary" onClick={resetVisit}>Replay visit</button>}
              {stage !== "pending" && stage !== "served" && stage !== "missed" && <button type="button" className="spotly-action-tertiary" onClick={resetVisit}>Start again</button>}
            </div>
            <div className="spotly-ledger-footer">A business action updates the same example ticket. Live actions require a signed-in merchant.</div>
          </div>
        </div>
      </section>

      <section className="spotly-stock-section" id="future-availability" aria-labelledby="spotly-stock-title">
        <div className="spotly-stock-intro">
          <span className="spotly-experience-eyebrow">WHAT'S NEXT / SMARTTIJORI CONCEPT</span>
          <h2 id="spotly-stock-title">If it's available, <span>it should actually be available.</span></h2>
          <p>One last item. Two places to buy it. Explore what a future connected retail experience could prevent.</p>
          <span className="spotly-future-chip">Future integration · Not a live Spotly feature</span>
        </div>
        <div className="spotly-stock-board">
          <div className="spotly-stock-product">
            <span>EXAMPLE PRODUCT / ONE UNIT</span>
            <div className="spotly-product-illustration" aria-hidden="true"><div className="spotly-product-box"><span>LOCAL</span><strong>01</strong></div></div>
            <strong>Last available item</strong>
            <small>Invented example · not connected to inventory</small>
          </div>
          <div className="spotly-stock-controls">
            <div className="spotly-stock-status" aria-live="polite">
              <small>SHARED AVAILABILITY</small>
              <h3>{stockStatus[stock].heading}</h3>
              <p>{stockStatus[stock].detail}</p>
            </div>
            <div className="spotly-stock-grid">
              <button type="button" onClick={() => allocate("online")} disabled={stock !== "available"}>
                <span>ONLINE STORE</span><strong>Reserve last item</strong>
              </button>
              <button type="button" onClick={() => allocate("counter")} disabled={stock !== "available"}>
                <span>PHYSICAL COUNTER</span><strong>Sell last item</strong>
              </button>
            </div>
            <div className="spotly-stock-footer">
              <button type="button" onClick={() => setStock("offline")}>Simulate disconnected counter</button>
              <button type="button" onClick={() => setStock("available")}>Reset example</button>
            </div>
            <p className="spotly-stock-disclaimer">This is a visual proposal. It does not reserve, sell, or update any real stock, and cannot guarantee synchronization during disconnection.</p>
          </div>
        </div>
      </section>
    </>
  );
}
