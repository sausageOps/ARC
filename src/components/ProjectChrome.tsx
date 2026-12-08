"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BwToggle,
  CONTACT_EMAIL,
  ContactLink,
  CrtLines,
  Grain,
  NavLink,
  Reveal,
} from "@/components/VhsPrimitives";
import VhsLoader from "@/components/VhsLoader";
import { markNavSeen, navSeen, useDevice, useSastClock, useSiteTime } from "@/lib/clock";
import { holdScreen, releaseScreen, usePageLoad } from "@/lib/screen";

export function ProjectChrome() {
  const [entered, setEntered] = useState(navSeen);
  const [loading, setLoading] = useState(() => !navSeen());
  const pageLoad = usePageLoad();

  const onLoaderDone = useCallback(() => {
    setLoading(false);
    releaseScreen();
  }, []);

  useEffect(() => {
    if (!navSeen()) holdScreen();
  }, []);

  const counterRef = useRef<HTMLSpanElement | null>(null);
  useSiteTime(counterRef);
  const sastClock = useSastClock();
  const device = useDevice();

  const chromeStyle = {
    "--source-ch": `Source: ${device || "—"}`.length,
    "--first-ch": 7,
  } as React.CSSProperties;

  useEffect(() => {
    if (loading) return;
    const raf = requestAnimationFrame(() => {
      setEntered(true);
      markNavSeen();
    });
    return () => cancelAnimationFrame(raf);
  }, [loading]);

  return (
    <>
      <div className="vhs-crt" aria-hidden={true}>
        <CrtLines />
        <Grain />
        <div className="vhs-crt-roll" />
      </div>

      <header className="vhs-head pj-chrome" style={chromeStyle}>
        <Link href="/" className="vhs-logo">
          <span className="vhs-logo-mark">
            <span className={`vhs-logo-i${entered ? " is-in" : ""}`}>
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
            <Reveal on={entered} i={1}>
              Year
            </Reveal>
            <Reveal on={entered} i={1}>
              <span className="vhs-year">2026</span>
            </Reveal>
          </span>
        </Link>

        <Reveal on={entered} i={2} className="vhs-counter">
          <span ref={counterRef}>00:00:00</span>
        </Reveal>

        <Reveal on={entered} i={3} className="vhs-home">
          <NavLink href="/">Home</NavLink>
        </Reveal>

        <nav className="vhs-nav">
          <Reveal on={entered} i={4} className="vhs-nav-about">
            <NavLink href="/profile">Profile</NavLink>
          </Reveal>
          <Reveal on={entered} i={4} className="vhs-nav-gallery">
            <NavLink href="/news-watch">News Watch</NavLink>
          </Reveal>
          <Reveal on={entered} i={4}>
            <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
          </Reveal>
        </nav>
      </header>

      <footer className="vhs-foot pj-chrome" style={chromeStyle}>
        <Reveal on={entered} i={9}>
          {sastClock || "00:00"}
          <span className="vhs-tz"> SAST</span>
        </Reveal>
        <Reveal on={entered} i={9} className="vhs-bw">
          <BwToggle />
        </Reveal>
        <Reveal on={entered} i={10} className="vhs-source">
          <span>Source: {device || "—"}</span>
        </Reveal>
        <Reveal on={entered} i={11} className="vhs-email">
          <ContactLink label="Email" />
        </Reveal>
      </footer>

      {loading && (
        <VhsLoader
          progress={pageLoad.progress}
          ready={pageLoad.ready}
          onDone={onLoaderDone}
        />
      )}
    </>
  );
}
