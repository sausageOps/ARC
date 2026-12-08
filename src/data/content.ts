import rawSiteData from "./site-data.json";

export interface FocusPoint {
  x: number;
  y: number;
}

export interface MediaAsset {
  kind: "image" | "video";
  src: string;
  width: number;
  height: number;
  alt?: string;
  focus?: FocusPoint | null;
  poster?: string | null;
  still?: {
    src: string;
    width: number;
    height: number;
  } | null;
  pair?: boolean;
}

export interface HomeProject {
  slug: string;
  title: string;
  discipline: string;
  description: string;
  video?: string | null;
  year?: number;
  cover: {
    kind: "image";
    src: string;
    width: number;
    height: number;
    alt?: string;
    focus?: FocusPoint | null;
  };
  sleeve?: {
    kind: "image";
    src: string;
    width: number;
    height: number;
    alt?: string;
    focus?: FocusPoint | null;
  } | null;
}

export interface AboutRole {
  label: string;
  years: string;
}

export interface AboutSocial {
  label: string;
  href?: string;
}

export interface AboutData {
  intro: string;
  engagements: string[];
  achievements: string[];
  socials: AboutSocial[];
  history: AboutRole[];
  currently: string[];
  date: string;
  availability: string;
  portrait: {
    src: string;
    alt: string;
  };
}

export interface NewsWatchPicture {
  src: string;
  width: number;
  height: number;
  slug?: string;
  title: string;
}

export interface NewsWatchData {
  pictures: NewsWatchPicture[];
  headlines: string[];
  animationDuration: string;
}

export interface ProjectSection {
  key: string;
  at: number;
  label: string;
  lead: string;
  body: string[];
}

export interface NextProjectLink {
  slug: string;
  title: string;
  discipline?: string;
  sleeve: string;
  photo: string;
}

export interface WorkProject {
  title: string;
  client: string;
  year?: number;
  services: string[];
  results: string[];
  description?: string;
  summary?: string;
  url?: string | null;
  slides: MediaAsset[];
  sections?: ProjectSection[];
  next?: NextProjectLink | null;
  seoDescription: string;
}

interface SiteDataSchema {
  home: { projects: HomeProject[] };
  profile: { about: AboutData };
  newsWatch: NewsWatchData;
  work: Record<string, WorkProject>;
}

const siteData = rawSiteData as unknown as SiteDataSchema;

export const homeProjects: HomeProject[] = siteData.home.projects;
export const aboutData: AboutData = siteData.profile.about;
export const newsWatchData: NewsWatchData = siteData.newsWatch;
export const workProjects: Record<string, WorkProject> = siteData.work;

export function getHomeProjects(): HomeProject[] {
  return homeProjects;
}

export function getProfileData(): AboutData {
  return aboutData;
}

export function getNewsWatchData(): NewsWatchData {
  return newsWatchData;
}

export function getWorkSlugs(): string[] {
  return Object.keys(workProjects);
}

export function getAllWorkSlugs(): string[] {
  return Object.keys(workProjects);
}

export function getWorkProject(slug: string): WorkProject | undefined {
  return workProjects[slug];
}
