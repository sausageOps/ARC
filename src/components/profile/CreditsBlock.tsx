"use client";

/**
 * The [bracketed] credit columns on the profile page, and the items they
 * contain (achievement links, certificate markers, social links).
 *
 * Split out of ProfileClient during Phase 6. The heading/`Reveal` structure and
 * stagger indices are unchanged, so the reveal choreography is identical.
 */
import type { ReactNode } from "react";
import { ContactLink, LinkArrow, Reveal } from "@/components/VhsPrimitives";
import type { AboutData, AboutSocial } from "@/data/content";
import { findCertificate } from "./certificates";
import { ACHIEVEMENT_LINKS } from "./links";

function AchievementItem({ line }: { line: string }) {
  const href = ACHIEVEMENT_LINKS[line.trim().toLowerCase()];
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {line}
        <LinkArrow />
      </a>
    );
  }
  if (findCertificate(line)) {
    return <span data-cert={line}>{line}</span>;
  }
  return <>{line}</>;
}

function SocialItem({ social }: { social: AboutSocial }) {
  if (!social.href) return <>{social.label}</>;
  if (social.href.startsWith("mailto:")) {
    return (
      <ContactLink
        label={social.label}
        email={social.href.slice(7)}
        arrow={true}
      />
    );
  }
  return (
    <a href={social.href} target="_blank" rel="noopener noreferrer">
      {social.label}
      <LinkArrow />
    </a>
  );
}

function CreditsColumn({
  label,
  side,
  items,
  className,
}: {
  label: string;
  side: "left" | "right";
  items: { key: string; node: ReactNode }[];
  className?: string;
}) {
  return (
    <section
      className={`vhs-about-col${className ? ` ${className}` : ""}`}
      data-side={side}
    >
      <h2 className="vhs-about-line">
        <Reveal i={0}>[{label}]</Reveal>
      </h2>
      <ul>
        {items.map((item, idx) => (
          <li key={item.key} className="vhs-about-line">
            <Reveal i={idx + 1}>{item.node}</Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CreditsBlock({ about }: { about: AboutData }) {
  return (
    <>
      <div className="vhs-about-introblock">
        <p>
          <Reveal i={1}>{about.intro}</Reveal>
        </p>
      </div>

      <div className="vhs-about-pair">
        <CreditsColumn
          label="Engagements"
          side="left"
          items={about.engagements.map((e) => ({ key: e, node: e }))}
        />
        <CreditsColumn
          label="Achievements"
          side="right"
          items={about.achievements.map((a) => ({
            key: a,
            node: <AchievementItem line={a} />,
          }))}
        />
      </div>

      <div className="vhs-about-pair">
        <CreditsColumn
          label="History"
          side="left"
          className="is-history"
          items={about.history.map((h) => ({
            key: h.label,
            node: (
              <span className="vhs-about-role">
                <span>{h.label}</span>
                <span className="vhs-about-leader" aria-hidden={true} />
                <span>{h.years}</span>
              </span>
            ),
          }))}
        />
        <CreditsColumn
          label="Socials"
          side="right"
          items={about.socials.map((s) => ({
            key: s.label,
            node: <SocialItem social={s} />,
          }))}
        />
      </div>
    </>
  );
}

export { CreditsBlock };
