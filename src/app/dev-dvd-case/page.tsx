import { notFound } from "next/navigation";
import DvdCaseInspector from "@/components/dev/DvdCaseInspector";
import { getHomeProjects } from "@/data/content";

export default function DvdCaseDiagnosticPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <DvdCaseInspector projects={getHomeProjects()} />;
}
