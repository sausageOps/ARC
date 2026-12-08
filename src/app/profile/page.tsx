import type { Metadata } from "next";
import ProfileClient from "@/components/ProfileClient";
import { ProjectChrome } from "@/components/ProjectChrome";
import { TvGlass } from "@/components/VhsPrimitives";
import { getProfileData } from "@/data/content";

const PROFILE_DESCRIPTION =
  "Arc: a multi-disciplinary designer and Awwwards Juror with over 7 years of experience crafting digital products for agencies, studios and startups.";

export const metadata: Metadata = {
  title: "Profile",
  description: PROFILE_DESCRIPTION,
  openGraph: {
    title: "Profile — Arc ©'26",
    description: PROFILE_DESCRIPTION,
  },
  twitter: {
    title: "Profile — Arc ©'26",
    description: PROFILE_DESCRIPTION,
  },
};

export default function ProfilePage() {
  const about = getProfileData();
  return (
    <div className="tv">
      <main className="vhs pj">
        <ProjectChrome />
        <ProfileClient about={about} />
      </main>
      <TvGlass />
    </div>
  );
}
