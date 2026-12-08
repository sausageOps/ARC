import type { Metadata } from "next";
import NotFoundClient from "@/components/NotFoundClient";
import { CrtLines, Grain, TvGlass } from "@/components/VhsPrimitives";

export const metadata: Metadata = {
  title: {
    absolute: "404 — Arc ©'26",
  },
  description: "This page isn't on the tape. Head back to Arc's selected work.",
  // No explicit `robots` here on purpose: Next.js already emits
  // `<meta name="robots" content="noindex">` for not-found responses.
  // Declaring robots at this level produced a SECOND robots tag, so the
  // override was removed rather than duplicating the directive.
};

export default function NotFound() {
  return (
    <div className="tv">
      <main className="vhs nf">
        <div className="vhs-crt" aria-hidden={true}>
          <CrtLines />
          <Grain />
          <div className="vhs-crt-roll" />
        </div>
        <NotFoundClient />
      </main>
      <TvGlass />
    </div>
  );
}
