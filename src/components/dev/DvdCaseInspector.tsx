"use client";

import { useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import BentPostProcess, { BENT_CANVAS } from "@/components/three/BentPostProcess";
import TapeStudioEnv from "@/components/three/TapeStudioEnv";
import DvdCase from "@/components/three/tape-deck/DvdCase";
import { SafeImageLoader } from "@/components/three/SafeLoaders";
import { AdaptiveDpr } from "@/components/three/tape-deck/Rig";
import { sized } from "@/lib/tape-dims";
import type { HomeProject } from "@/data/content";

const VIEWS = [
  { id: "front", label: "Front", yaw: 0 },
  { id: "quarter", label: "Three-quarter · 20°", yaw: Math.PI / 9 },
  { id: "strong", label: "Three-quarter · 45°", yaw: Math.PI / 4 },
  { id: "side", label: "Side / spine", yaw: Math.PI / 2 },
  { id: "rear", label: "Rear", yaw: Math.PI },
] as const;

function CaseModel({ project, yaw }: { project: HomeProject; yaw: number }) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const drive = useMemo(() => ({ speed: 0, out: 0, lit: 1 }), []);
  const url = sized(project.sleeve?.src ?? project.cover.src);

  useEffect(() => {
    let cancelled = false;
    const loader = new SafeImageLoader();
    const loaded = loader.load(url, (asset) => {
      if (!cancelled) setImage(asset);
    });
    return () => {
      cancelled = true;
      loaded.src = "";
    };
  }, [url]);

  if (!image) return null;
  return (
    <group rotation={[0, yaw, Math.PI / 2]} scale={0.011}>
      <DvdCase
        image={image}
        title={project.title}
        description={project.description}
        discipline={project.discipline}
        year={project.year}
        drive={drive}
        priority={0}
        sourceReady={true}
        onPrepared={() => {}}
      />
    </group>
  );
}

export default function DvdCaseInspector({ projects }: { projects: HomeProject[] }) {
  const [projectSlug, setProjectSlug] = useState(
    projects.find((project) => project.slug === "depthfirst")?.slug ?? projects[0]?.slug ?? "",
  );
  const [viewId, setViewId] = useState<(typeof VIEWS)[number]["id"]>("front");
  const [maxDpr, setMaxDpr] = useState(1.5);
  const [dprCap, setDprCap] = useState(1.5);

  useEffect(() => {
    const nextMax = window.matchMedia("(pointer: coarse)").matches ? 1.25 : 1.5;
    setMaxDpr(nextMax);
    setDprCap(nextMax);
  }, []);
  const project = projects.find((entry) => entry.slug === projectSlug) ?? projects[0];
  const view = VIEWS.find((entry) => entry.id === viewId) ?? VIEWS[0];

  return (
    <main style={{ minHeight: "100dvh", background: "#111214", color: "#e9e8e3", padding: 20, font: "14px/1.4 Arial, sans-serif" }}>
      <header style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
        <strong>DVD case diagnostic · development only</strong>
        <label>
          Project&nbsp;
          <select value={projectSlug} onChange={(event) => setProjectSlug(event.target.value)}>
            {projects.map((entry) => <option key={entry.slug} value={entry.slug}>{entry.title}</option>)}
          </select>
        </label>
        <span style={{ color: "#a8a8a2" }}>{project?.title} · {view.label}</span>
      </header>
      <section style={{ height: "min(78vh, 760px)", minHeight: 480, border: "1px solid #303236", background: "#202124" }}>
        <Canvas
          dpr={[1, dprCap]}
          frameloop="demand"
          gl={BENT_CANVAS}
          camera={{ fov: 14, position: [0, 0, 10], near: 0.1, far: 100 }}
        >
          <AdaptiveDpr high={dprCap === maxDpr} onChange={(high) => setDprCap(high ? maxDpr : 1)} />
          <BentPostProcess />
          <TapeStudioEnv />
          {project && <CaseModel key={project.slug} project={project} yaw={view.yaw} />}
        </Canvas>
      </section>
      <nav aria-label="DVD case view angle" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        {VIEWS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={viewId === entry.id}
            onClick={() => setViewId(entry.id)}
            style={{ padding: "9px 12px", color: "#f0eee8", background: viewId === entry.id ? "#45484d" : "#25272a", border: "1px solid #56595d", borderRadius: 3, cursor: "pointer" }}
          >
            {entry.label}
          </button>
        ))}
      </nav>
      <p style={{ color: "#aaa", marginTop: 12 }}>Uses the current DvdCase component, HOME artwork data, HOME environment, post-processing, camera and adaptive renderer settings. This route is gated to development and does not alter the HOME carousel.</p>
    </main>
  );
}
