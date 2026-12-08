import type { Metadata } from "next";
import NewsWatchClient from "@/components/NewsWatchClient";
import { ProjectChrome } from "@/components/ProjectChrome";
import { TvGlass } from "@/components/VhsPrimitives";
import { getNewsWatchData } from "@/data/content";
import { pageMetadata } from "@/lib/metadata";

const NEWS_WATCH_DESCRIPTION =
  "News Watch: pictures from every project on a spinning globe, and the latest news, from DepthFirst's $80M Series B to RemyShoots' CSSDA awards.";

export const metadata: Metadata = pageMetadata({
  path: "/news-watch",
  title: "News Watch",
  description: NEWS_WATCH_DESCRIPTION,
});

export default function NewsWatchPage() {
  const { pictures, headlines, animationDuration } = getNewsWatchData();
  return (
    <div className="tv">
      <main className="vhs nw">
        <ProjectChrome />
        {/* Primary heading. The visible title is drawn inside the WebGL scene,
            which assistive tech cannot read, so the page title is exposed here
            visually-hidden and the composition is unchanged. */}
        <h1 className="sr-only">News Watch</h1>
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
