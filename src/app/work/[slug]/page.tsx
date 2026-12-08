import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProjectClient from "@/components/ProjectClient";
import { ProjectChrome } from "@/components/ProjectChrome";
import { TvGlass } from "@/components/VhsPrimitives";
import { getWorkProject, getWorkSlugs } from "@/data/content";
import { pageMetadata } from "@/lib/metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return getWorkSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = getWorkProject(slug);
  if (!project) return {};
  const description: string = project.seoDescription || project.summary || "";
  return pageMetadata({
    path: `/work/${slug}`,
    title: project.title,
    description,
  });
}

export default async function WorkProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getWorkProject(slug);
  if (!project) notFound();

  const { seoDescription: _seo, ...clientProps } = project;

  return (
    <div className="tv">
      <main className="vhs pj">
        <ProjectChrome />
        <ProjectClient {...clientProps} />
      </main>
      <TvGlass />
    </div>
  );
}
