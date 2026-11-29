"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { animate, animeReveal, BrandMark, Ic, motionEnabled } from "@spotly/ui";
import { useAuthStore } from "@/store/auth.store";
import { env } from "@/lib/env";
import UnifiedVisitStory from "@/components/UnifiedVisitStory";

const steps = [
  ["01", "Request", "Send your request to the outlet."],
  ["02", "Accepted", "Your place is confirmed."],
  ["03", "Called", "Go to the counter when called."],
] as const;

const questions = [
  [
    "Is my place confirmed immediately?",
    "Only after the business accepts your request.",
  ],
  [
    "Will I get an exact wait time?",
    "Not currently. Spotly shows the confirmed queue state instead.",
  ],
  [
    "How do I follow my turn?",
    "Keep the queue page open and reconnect if updates pause.",
  ],
] as const;

const categories = [
  ["Coffee", Ic.Clock, "Coffee shops and quick service"],
  ["Health", Ic.Activity, "Clinics and personal care"],
  ["Dining", Ic.Store, "Restaurants and walk-ins"],
  ["Services", Ic.Grid, "Everyday appointments and errands"],
] as const;

export default function LandingPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const pageRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const intro = animeReveal(
      page.querySelectorAll<HTMLElement>("[data-anime-intro]"),
      { translateY: [24, 0], duration: 720 },
    );
    const rules = motionEnabled()
      ? animate(page.querySelectorAll<HTMLElement>(".journey-card-rule"), {
          scaleX: [0, 1],
          transformOrigin: "left center",
          delay: 520,
          duration: 520,
          ease: "out(3)",
        })
      : null;
    const sectionAnimations: Array<{ revert: () => void }> = [];
    const teardown: Array<() => void> = [];
    if ("IntersectionObserver" in window) {
      page.querySelectorAll<HTMLElement>("[data-anime-scroll]").forEach((section) => {
        const observer = new IntersectionObserver(([entry]) => {
          if (!entry?.isIntersecting || !motionEnabled()) return;
          const animation = animate(section.querySelectorAll<HTMLElement>(".step-card,.category-card,.marketing-callout"), {
            opacity: [0, 1],
            translateY: [28, 0],
            delay: (_element, index) => (index ?? 0) * 55,
            duration: 620,
            ease: "out(4)",
          });
          if (animation) sectionAnimations.push(animation);
          observer.disconnect();
        }, { threshold: 0.14 });
        observer.observe(section);
        teardown.push(() => observer.disconnect());
      });
    }
    page.querySelectorAll<HTMLElement>(".step-card,.category-card,.queue-demo").forEach((element) => {
      const enter = () => { if (motionEnabled()) animate(element, { translateY: -4, scale: 1.012, duration: 220, ease: "out(3)" }); };
      const leave = () => { if (motionEnabled()) animate(element, { translateY: 0, scale: 1, duration: 280, ease: "out(3)" }); };
      element.addEventListener("pointerenter", enter);
      element.addEventListener("pointerleave", leave);
      element.addEventListener("focusin", enter);
      element.addEventListener("focusout", leave);
      teardown.push(() => {
        element.removeEventListener("pointerenter", enter);
        element.removeEventListener("pointerleave", leave);
        element.removeEventListener("focusin", enter);
        element.removeEventListener("focusout", leave);
      });
    });
    return () => {
      teardown.forEach((cleanup) => cleanup());
      sectionAnimations.forEach((animation) => animation.revert());
      intro?.revert();
      rules?.revert();
    };
  }, []);

  const start = () =>
    user ? router.push("/home") : router.push("/auth/sign-in?returnTo=%2Fhome");

  return (
    <div className="marketing-page">
      <header className="marketing-header">
        <a href="#top" className="brand-lockup" aria-label="Spotly home">
          <span className="brand-mark">
            <BrandMark />
          </span>
          <span className="brand-name">spotly.</span>
        </a>
        <nav className="marketing-nav" aria-label="Primary navigation">
          <a href="#how">How it works</a>
          <a href="#categories">Explore</a>
          <a href={env.NEXT_PUBLIC_MERCHANT_URL}>For businesses</a>
        </nav>
        <div className="marketing-actions">
          <button
            className="button-secondary"
            onClick={() => router.push("/auth/sign-in?returnTo=%2Fhome")}
          >
            Sign in
          </button>
        </div>
      </header>

      <main id="top" ref={pageRef} className="marketing-main">
          <section className="marketing-hero" aria-labelledby="consumer-title">
          <div data-anime-intro>
            <div className="eyebrow">For your everyday places</div>
            <h1 id="consumer-title" className="consumer-editorial">
              Your place in line.
              <br />A clearer kind of day.
            </h1>
            <p>Find a local business, request a spot, and follow your turn.</p>
            <div className="marketing-cta">
              <button className="button-primary" onClick={start}>
                Find a place <Ic.Arrow />
              </button>
              <a
                className="button-secondary"
                href={env.NEXT_PUBLIC_MERCHANT_URL}
              >
                For businesses <Ic.Arrow />
              </a>
            </div>
          </div>
          <div className="landing-visual-stack"><NeighborhoodPreview /><QueuePreview /></div>
        </section>

        <section
          id="how"
          className="marketing-section"
          data-anime-scroll
          aria-labelledby="how-title"
        >
          <div className="section-kicker">A calmer rhythm</div>
          <h2 id="how-title">Keep your day moving while your place is held.</h2>
          <div className="steps-grid journey-grid" data-anime-intro>
            {steps.map(([number, title, copy]) => (
              <article className="step-card journey-card" key={number}>
                <div className="journey-card-top">
                  <span className="step-number">{number}</span>
                  <span className="journey-card-label">Spotly / {number}</span>
                </div>
                <div className="journey-card-rule" aria-hidden="true" />
                <div>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </div>
                <span className="journey-card-arrow" aria-hidden="true">
                  <Ic.Arrow size={18} />
                </span>
              </article>
            ))}
          </div>
        </section>

        <section
          id="categories"
          className="marketing-section"
          data-anime-scroll
          aria-labelledby="category-title"
        >
          <div className="section-kicker">Choose the next stop</div>
          <h2 id="category-title">Begin with what your day is asking for.</h2>
          <div className="categories-grid category-grid-reimagined" data-anime-intro>
            {categories.map(([label, Icon, copy]) => (
              <button className="category-card category-card-button" key={label} onClick={start}>
                <span className="category-icon"><Icon size={20} /></span>
                <span className="category-card-copy">
                  <h3>{label}</h3>
                  <p>{copy}</p>
                </span>
                <span className="category-card-arrow" aria-hidden="true">
                  <Ic.Arrow size={16} />
                </span>
              </button>
            ))}
          </div>
        </section>

        <UnifiedVisitStory />

        <section
          className="marketing-section"
          data-anime-scroll
          aria-labelledby="questions-title"
        >
          <div className="section-kicker">Three useful questions</div>
          <h2 id="questions-title">Know what the queue means.</h2>
          <div className="steps-grid questions-grid" data-anime-intro>
            {questions.map(([question, answer]) => (
              <article className="step-card" key={question}>
                <h3>{question}</h3>
                <p>{answer}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="marketing-section" data-anime-scroll>
          <div className="marketing-callout" data-anime-intro>
            <div>
              <div className="section-kicker">For walk-in businesses</div>
              <h2>Run a better queue.</h2>
              <p>
                Accept requests, call the next customer, and keep your front
                desk focused.
              </p>
            </div>
            <a className="button-primary" href={env.NEXT_PUBLIC_MERCHANT_URL}>
              For businesses <Ic.Arrow />
            </a>
          </div>
        </section>

        <footer className="marketing-footer">
          <span>spotly. © {new Date().getFullYear()}</span>
          <nav>
            <a href="#how">How it works</a>
            <a href={env.NEXT_PUBLIC_MERCHANT_URL}>For businesses</a>
          </nav>
        </footer>
      </main>
    </div>
  );
}

function QueuePreview() {
  const [stage, setStage] = useState(0);
  const ticketRef = useRef<HTMLDivElement>(null);
  const states = [
    ["Request sent", "The business has received your request."],
    ["Place confirmed", "Your spot is confirmed."],
    ["Your turn", "Go to the counter when called."],
  ] as const;
  const [status, detail] = states[stage];

  useLayoutEffect(() => {
    const ticket = ticketRef.current;
    if (!ticket || !motionEnabled()) return;
    const animation = animate(ticket, {
      opacity: [0.35, 1],
      translateY: [10, 0],
      scale: [0.98, 1],
      duration: 420,
      ease: "out(4)",
    });
    return () => {
      animation.revert();
    };
  }, [stage]);

  return (
    <div className="queue-demo" data-anime-intro aria-label="Example journey, sample data">
      <div className="queue-demo-head">
        <div>
          <div className="queue-demo-title">Example journey · Sample data</div>
          <div className="queue-demo-meta">Corner House · Main outlet</div>
        </div>
        <span className="status-chip">{status}</span>
      </div>
      <div className="queue-demo-ticket" ref={ticketRef}>
        <div className="queue-demo-meta">Your number</div>
        <strong>045</strong>
        <div className="queue-demo-status">{status}</div>
        <p>{detail}</p>
      </div>
      <button
        className="button-secondary queue-demo-action"
        onClick={() =>
          setStage((value) => (value === states.length - 1 ? 0 : value + 1))
        }
      >
        {stage === states.length - 1
          ? "Replay example"
          : `Show ${stage === 0 ? "accepted" : "called"} state`}{" "}
        <Ic.Arrow />
      </button>
      <div className="queue-demo-meta" style={{ marginTop: 18 }}>
        This is illustrative sample data. It never changes a real queue.
      </div>
    </div>
  );
}

/** Public interactive category sketch; no invented stores, coordinates or live availability. */
function NeighborhoodPreview() {
  const places = [
    { name: "Coffee", detail: "A quick stop nearby", left: "22%", top: "28%" },
    { name: "Salon", detail: "A little time for yourself", left: "73%", top: "24%" },
    { name: "Health", detail: "Care, when you need it", left: "55%", top: "70%" },
    { name: "Dining", detail: "Somewhere to settle in", left: "19%", top: "72%" },
  ];
  const [selected, setSelected] = useState(0);
  return (
    <div className="spotly-neighborhood-preview" aria-label="Illustrative neighborhood with example categories">
      <div className="spotly-neighborhood-heading"><span>AROUND THE CORNER</span><span>ILLUSTRATIVE MAP</span></div>
      <div className="spotly-neighborhood-map">
        <svg viewBox="0 0 560 260" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-40 80L600 80M-40 175L600 175M100 -40L100 300M325 -40L325 300M460 -40L460 300" stroke="var(--surface)" strokeWidth="28" fill="none" />
          <path d="M-40 80L600 80M-40 175L600 175M100 -40L100 300M325 -40L325 300M460 -40L460 300" stroke="var(--border)" strokeDasharray="4 9" fill="none" />
          <path d="M92 174C140 155 182 100 240 80S320 120 360 175" stroke="var(--brand)" strokeWidth="3.5" fill="none" strokeDasharray="8 8" className="spotly-neighborhood-route" />
        </svg>
        {places.map((place, i) => (
          <button type="button" key={place.name} style={{ left: place.left, top: place.top }} className={`spotly-map-stop ${selected === i ? "is-selected" : ""}`} onClick={() => setSelected(i)} aria-pressed={selected === i} aria-label={`Explore ${place.name}`}>
            <span>{i+1}</span>{place.name}
          </button>
        ))}
      </div>
      <div className="spotly-neighborhood-selected">
        <span className="spotly-neighborhood-index">0{selected+1} / NEIGHBORHOOD</span>
        <strong>{places[selected].name}</strong>
        <span>{places[selected].detail}</span>
      </div>
    </div>
  );
}
