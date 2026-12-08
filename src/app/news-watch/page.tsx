import type { Metadata } from "next";
import NewsWatchClient from "@/components/NewsWatchClient";
import { ProjectChrome } from "@/components/ProjectChrome";
import { TvGlass } from "@/components/VhsPrimitives";
import { getNewsWatchData } from "@/data/content";

const NEWS_WATCH_DESCRIPTION =
  "News Watch: pictures from every project on a spinning globe, and the latest news, from DepthFirst's $80M Series B to RemyShoots' CSSDA awards.";

export const metadata: Metadata = {
  title: "News Watch",
  description: NEWS_WATCH_DESCRIPTION,
  openGraph: {
    title: "News Watch — Arc ©'26",
    description: NEWS_WATCH_DESCRIPTION,
  },
  twitter: {
    title: "News Watch — Arc ©'26",
    description: NEWS_WATCH_DESCRIPTION,
  },
};

export default function NewsWatchPage() {
  const { pictures, headlines, animationDuration } = getNewsWatchData();
  return (
    <div className="tv">
      <main className="vhs nw">
        <ProjectChrome />
        <NewsWatchClient pictures={pictures} />
        <div className="nw-ticker" role="marquee" aria-label="News">
          <div
            className="nw-ticker-track"
            style={{ animationDuration }}
          >
            {[false, true].map((hidden, copyIdx) => (
              <span
                key={copyIdx}
                className="nw-ticker-run"
                aria-hidden={hidden ? true : undefined}
              >
                {headlines.map((headline, idx) => (
                  <span key={idx}>
                    {headline} •
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </main>
      <TvGlass />
    </div>
  );
}
