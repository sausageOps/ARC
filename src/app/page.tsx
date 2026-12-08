import type { Metadata } from "next";
import HomeClient from "@/components/HomeClient";
import { getHomeProjects } from "@/data/content";
import { DEFAULT_DESCRIPTION, OG_IMAGE, SITE_NAME } from "@/lib/site";

// The root layout supplies title/description/openGraph defaults; this adds the
// explicit self-canonical for "/" so the homepage is not the only route
// without one.
// A page-level `openGraph` replaces the layout's object, so the inherited
// fields are repeated here rather than lost.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  description: DEFAULT_DESCRIPTION,
  openGraph: {
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    url: "/",
    siteName: SITE_NAME,
    type: "website",
    images: [OG_IMAGE],
  },
};

export default function HomePage() {
  const projects = getHomeProjects();
  return <HomeClient projects={projects} />;
}
