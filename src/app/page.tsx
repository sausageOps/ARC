import HomeClient from "@/components/HomeClient";
import { getHomeProjects } from "@/data/content";

export default function HomePage() {
  const projects = getHomeProjects();
  return <HomeClient projects={projects} />;
}
