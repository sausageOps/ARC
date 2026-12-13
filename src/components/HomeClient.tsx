"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import CursorCaption from "@/components/CursorCaption";
import VhsLoader from "@/components/VhsLoader";
import {
  BwToggle,
  CONTACT_EMAIL,
  ContactLink,
  CrtLines,
  Grain,
  NavLink,
  Reveal,
  TvGlass,
  useIntro,
} from "@/components/VhsPrimitives";
import type { HomeProject } from "@/data/content";
import {
  ARRIVAL_FALLBACK_TIMEOUT_MS,
  arrivalReducer,
  INITIAL_ARRIVAL_STATE,
} from "@/lib/arrival";
import { markNavSeen, navSeen, useDevice, useSastClock, useSiteTime } from "@/lib/clock";
import { afterFirstPaint, can3D } from "@/lib/gpu";
import { useLoadProgress } from "@/lib/screen";
import { transitionTo } from "@/lib/transitions";

const TapeDeck3D = dynamic(() => import("@/components/three/TapeDeck3D"), {
  ssr: false,
});
const FlatDeck = dynamic(() => import("@/components/FlatDeck"), {
  ssr: false,
});

const TAPE_STORAGE_KEY = "arc:tape";

function formatProjectLabel(project: HomeProject, index: number): string {
  return [project.title, String(index + 1).padStart(3, "0"), project.year]
    .filter(Boolean)
    .join(", ");
}

function SwapText({
  k,
  children,
  className,
  delay = 0,
  leaving,
  outDelay = 0,
}: {
  k: string;
  children: ReactNode;
  className?: string;
  delay?: number;
  leaving: boolean;
  outDelay?: number;
}) {
  return (
    <span className={`swap${className ? ` ${className}` : ""}`}>
      <span
        key={leaving ? `out-${k}` : k}
        className={`swap-i${leaving ? " swap-out" : ""}`}
        style={{ animationDelay: `${leaving ? outDelay : delay}s` }}
      >
        {children}
      </span>
    </span>
  );
}

function useSwappedProject(active: HomeProject | undefined) {
  const [shown, setShown] = useState(active);
  const latestRef = useRef(active);
  useEffect(() => {
    latestRef.current = active;
  }, [active]);

  const leaving = Boolean(active && shown && active.slug !== shown.slug);
  useEffect(() => {
    if (!leaving || !shown) return;
    const id = window.setTimeout(() => {
      setShown(latestRef.current);
    }, 600);
    return () => window.clearTimeout(id);
  }, [leaving, shown]);

  return { shown: shown ?? active, leaving };
}

export default function HomeClient({ projects }: { projects: HomeProject[] }) {
  const router = useRouter();
  const [caseStyle, setCaseStyle] = useState<"dvd" | "vhs">("dvd");
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    if (new URLSearchParams(window.location.search).get("case") === "vhs") {
      setCaseStyle("vhs");
    }
  }, []);
  const loadProgress = useLoadProgress();
  const [arrival, dispatchArrival] = useReducer(
    arrivalReducer,
    INITIAL_ARRIVAL_STATE,
  );
  const { phase: arrivalPhase, ready: deckReady, degraded: deckDegraded } = arrival;
  // The legacy intro may be released by the timeout, but that is not readiness.
  const introReleased = deckReady || deckDegraded;

  const handleReady = useCallback(() => {
    dispatchArrival({ type: "ready" });
  }, []);
  const handleLeadReady = useCallback(() => {
    dispatchArrival({ type: "lead-ready" });
  }, []);
  const handleLoaderExitStart = useCallback(() => {
    dispatchArrival({ type: "loader-exit" });
  }, []);
  const handleArrivalComplete = useCallback(() => {
    dispatchArrival({ type: "handoff-complete" });
  }, []);

  const [alreadyVisited] = useState(navSeen);
  const [loaderDone, setLoaderDone] = useState(alreadyVisited);
  const handleLoaderDone = useCallback(() => setLoaderDone(true), []);

  const [mode, setMode] = useState<"3d" | "flat" | null>(() =>
    alreadyVisited ? (can3D() ? "3d" : "flat") : null,
  );

  useEffect(() => {
    if (!mode) {
      return afterFirstPaint(() => setMode(can3D() ? "3d" : "flat"));
    }
  }, [mode]);

  useEffect(() => {
    if (!mode || introReleased) return;
    const id = window.setTimeout(() => {
      console.warn("[deck] not ready after 15s; showing the page without waiting");
      dispatchArrival({ type: "timeout" });
    }, ARRIVAL_FALLBACK_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [mode, introReleased]);

  const arrivalReveal =
    !alreadyVisited &&
    (arrivalPhase === "handoff" ||
      arrivalPhase === "complete" ||
      arrivalPhase === "degraded");
  const { year, textIn, spiralIn } = useIntro(
    loadProgress / 100,
    introReleased,
    loaderDone,
    alreadyVisited ? undefined : arrivalReveal,
  );
  const chromeIn = alreadyVisited || textIn;

  useEffect(() => {
    if (textIn) markNavSeen();
  }, [textIn]);

  const [focusIndex, setFocusIndex] = useState(0);
  const tapeStorageKey = TAPE_STORAGE_KEY;

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(tapeStorageKey);
      const idx = projects.findIndex((project) => project.slug === saved);
      if (idx > 0) setFocusIndex(idx);
    } catch {}
  }, [projects, tapeStorageKey]);

  useEffect(() => {
    try {
      if (projects[focusIndex]) {
        sessionStorage.setItem(tapeStorageKey, projects[focusIndex].slug);
      }
    } catch {}
  }, [focusIndex, projects, tapeStorageKey]);

  const sastClock = useSastClock();
  const counterRef = useRef<HTMLSpanElement | null>(null);
  const [timerStarted, setTimerStarted] = useState(false);

  useEffect(() => {
    if (!spiralIn || timerStarted) return;
    const id = window.setTimeout(() => setTimerStarted(true), 8000);
    return () => window.clearTimeout(id);
  }, [spiralIn, timerStarted]);

  useSiteTime(counterRef, alreadyVisited || timerStarted);

  const device = useDevice();
  const chromeStyle = {
    "--source-ch": `Source: ${device || "—"}`.length,
    "--first-ch": 7,
  } as React.CSSProperties;

  const deckProjects = useMemo(
    () =>
      projects.map((project) => ({
        slug: project.slug,
        title: project.title,
        description: project.description,
        discipline: project.discipline,
        year: project.year,
        cover: { src: project.cover.src, focus: project.cover.focus },
        sleeve: project.sleeve?.src,
      })),
    [projects],
  );

  const handleOpen = useCallback(
    (idx: number) => {
      transitionTo(() => router.push(`/work/${projects[idx].slug}`));
    },
    [router, projects],
  );

  const activeProject = projects[focusIndex] ?? projects[0];
  const { shown, leaving } = useSwappedProject(activeProject);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const liveRegionRef = useRef<HTMLParagraphElement | null>(null);
  const handleSettle = useCallback(
    (idx: number) => {
      const project = projects[idx];
      if (liveRegionRef.current && project) {
        liveRegionRef.current.textContent = formatProjectLabel(project, idx);
      }
      if (project) router.prefetch(`/work/${project.slug}`);
      setTimerStarted(true);
    },
    [projects, router],
  );

  const [centerBox, setCenterBox] = useState<{
    centerY: number;
    width: number;
    height: number;
  } | null>(null);

  return (
    <div
      className="tv"
      data-arrival-phase={arrivalPhase}
      data-deck-ready={deckReady}
    >
      <main className="vhs">
        <div className="vhs-crt" aria-hidden={true}>
          <CrtLines />
          <Grain />
          <div className="vhs-crt-roll" />
        </div>

        <header className="vhs-head" data-tape-top={true} style={chromeStyle}>
          <Link href="/" className="vhs-logo">
            <span className="vhs-logo-mark">
              <span className={`vhs-logo-i${chromeIn ? " is-in" : ""}`}>
                <picture>
                  <source
                    media="(max-width: 700px)"
                    srcSet="/brand/arc-bands.svg"
                    width={67}
                    height={30}
                  />
                  <img
                    src="/brand/arc-logo.svg"
                    width={115}
                    height={30}
                    alt="Arc — home"
                  />
                </picture>
              </span>
            </span>
            <img
              className="vhs-logo-rule"
              src="/brand/logo-rule.svg"
              width={115}
              height={2}
              alt=""
            />
            <span className="vhs-logo-meta">
              <Reveal on={chromeIn} i={1}>
                Year
              </Reveal>
              <Reveal on={chromeIn} i={1}>
                <span className="vhs-year">
                  20{String(alreadyVisited ? 26 : year).padStart(2, "0")}
                </span>
              </Reveal>
            </span>
          </Link>

          <Reveal on={chromeIn} i={2} className="vhs-counter">
            <span ref={counterRef}>00:00:00</span>
          </Reveal>

          <Reveal on={chromeIn} i={3} className="vhs-home">
            <Link href="/" aria-current="page">
              Home
            </Link>
          </Reveal>

          <nav className="vhs-nav">
            <Reveal on={chromeIn} i={5} className="vhs-nav-about">
              <NavLink href="/profile">Profile</NavLink>
            </Reveal>
            <Reveal on={chromeIn} i={5} className="vhs-nav-gallery">
              <NavLink href="/news-watch">News Watch</NavLink>
            </Reveal>
            <Reveal on={chromeIn} i={5}>
              <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
            </Reveal>
          </nav>
        </header>

        <section
          className="vhs-canvas"
          role="region"
          aria-roledescription="carousel"
          aria-label="Projects"
          aria-describedby="deck-help"
        >
          <p id="deck-help" className="sr-only">
            Use the left and right arrow keys to move between projects, and Enter
            to open the one in the centre.
          </p>

          {mode === "flat" && (
            <FlatDeck
              projects={deckProjects}
              caseStyle={caseStyle}
              intro={spiralIn}
              entered={alreadyVisited}
              hidden={false}
              focusIndex={focusIndex}
              arrivalPhase={arrivalPhase}
              onLeadReady={handleLeadReady}
              onArrivalComplete={handleArrivalComplete}
              onReady={handleReady}
              onActive={setFocusIndex}
              onOpen={handleOpen}
              onSettle={handleSettle}
              onHover={setHoveredIdx}
              onLayout={setCenterBox}
            />
          )}

          {mode === "3d" && (
            <TapeDeck3D
              projects={deckProjects}
              caseStyle={caseStyle}
              intro={spiralIn}
              entered={alreadyVisited}
              hidden={false}
              focusIndex={focusIndex}
              arrivalPhase={arrivalPhase}
              onLeadReady={handleLeadReady}
              onArrivalComplete={handleArrivalComplete}
              onReady={handleReady}
              onActive={setFocusIndex}
              onOpen={handleOpen}
              onSettle={handleSettle}
              onHover={setHoveredIdx}
              onLayout={setCenterBox}
            />
          )}

          {activeProject && centerBox && (
            <Link
              href={`/work/${activeProject.slug}`}
              prefetch={false}
              className="vhs-open"
              aria-label={`Open ${formatProjectLabel(activeProject, focusIndex)}`}
              style={{
                top: centerBox.centerY,
                width: centerBox.width,
                height: centerBox.height,
              }}
            />
          )}
        </section>

        <p
          ref={liveRegionRef}
          className="sr-only"
          aria-live="polite"
          aria-atomic="true"
        />

        {shown && (
          <section className="vhs-caption" data-tape-bottom={true}>
            <h1 className="vhs-caption-name">
              <Reveal on={textIn} i={6}>
                <Link
                  href={`/work/${activeProject.slug}`}
                  className="vhs-title-link"
                  prefetch={false}
                  aria-label={activeProject.title}
                  tabIndex={-1}
                  draggable={false}
                >
                  <SwapText
                    k={`n-${shown.slug}`}
                    leaving={leaving}
                    outDelay={0.14}
                  >
                    {shown.title}
                  </SwapText>
                </Link>
              </Reveal>
            </h1>

            <Reveal on={textIn} i={7} className="vhs-caption-desc">
              <SwapText
                k={`s-${shown.slug}`}
                delay={0.07}
                leaving={leaving}
                outDelay={0.07}
              >
                {shown.description}
              </SwapText>
            </Reveal>

            <Reveal on={textIn} i={8} className="vhs-caption-discipline">
              <SwapText k={`d-${shown.slug}`} delay={0.14} leaving={leaving}>
                {shown.discipline}
              </SwapText>
            </Reveal>
          </section>
        )}

        <footer className="vhs-foot" style={chromeStyle}>
          <Reveal on={chromeIn} i={9}>
            {sastClock || "00:00"}
            <span className="vhs-tz"> SAST</span>
          </Reveal>
          <Reveal on={chromeIn} i={9} className="vhs-bw">
            <BwToggle />
          </Reveal>
          <Reveal on={chromeIn} i={10} className="vhs-source">
            <span>Source: {device || "—"}</span>
          </Reveal>
          <Reveal on={chromeIn} i={11} className="vhs-email">
            <ContactLink label="Email" />
          </Reveal>
        </footer>

        <CursorCaption
          text={hoveredIdx !== null ? "[Play tape]" : null}
          idle={chromeIn ? "[Scroll/Drag]" : null}
        />

        {!loaderDone && (
          <VhsLoader
            progress={loadProgress / 100}
            ready={deckReady}
            canFinish={introReleased}
            onDone={handleLoaderDone}
            onExitStart={handleLoaderExitStart}
          />
        )}
      </main>
      <TvGlass />
    </div>
  );
}
