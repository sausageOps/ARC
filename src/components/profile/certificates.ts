/**
 * Certificate artwork for the profile page.
 *
 * Split out of ProfileClient during Phase 6. The data and the lookup are
 * unchanged: the same seven records, the same `alt` strings, the same
 * normalisation rule (lowercase, strip a trailing "x2" style suffix).
 */

export const CERTIFICATES: Record<
  string,
  { src: string; width: number; height: number; alt: string }
> = {
  "awwwards jury": {
    src: "/certificates/awwwards-jury-2026.webp",
    width: 720,
    height: 960,
    alt: "Awwwards Jury 2026 certificate for Arc Marumo",
  },
  "awwwards honorable mention": {
    src: "/certificates/awwwards-honors-remyshoots.webp",
    width: 720,
    height: 955,
    alt: "Awwwards Honors certificate for RemyShoots, by Arc Marumo, 12 September 2026",
  },
  "cssda website of the day": {
    src: "/certificates/cssda-website-of-the-day-arcmarumo.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Website of the Day certificate, awarded to Arc Marumo, 22 October 2026",
  },
  "cssda special kudos": {
    src: "/certificates/cssda-special-kudos-remyshoots.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Special Kudos certificate for RemyShoots, awarded to Arc Marumo, 8 September 2026",
  },
  "cssda best ui design": {
    src: "/certificates/cssda-best-ui-remyshoots.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Best UI Design certificate for RemyShoots, awarded to Arc Marumo, 8 September 2026",
  },
  "cssda best ux design": {
    src: "/certificates/cssda-best-ux-remyshoots.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Best UX Design certificate for RemyShoots, awarded to Arc Marumo, 8 September 2026",
  },
  "cssda best innovation": {
    src: "/certificates/cssda-best-innovation-remyshoots.webp",
    width: 720,
    height: 1018,
    alt: "CSS Design Awards Best Innovation certificate for RemyShoots, awarded to Arc Marumo, 8 September 2026",
  },
};

export function findCertificate(line: string) {
  return CERTIFICATES[line.trim().toLowerCase().replace(/\s+x\d+$/, "")];
}
