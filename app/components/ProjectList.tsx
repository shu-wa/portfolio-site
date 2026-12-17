"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, AppWindow, Gamepad2, Grid2X2, Shapes, Terminal } from "lucide-react";
import { useState } from "react";
import type { Project } from "../../types/project";
import { isOrbisult, isTsudowa } from "../../lib/project-public";

type ProjectFilter = "all" | "app" | "game" | "system" | "design";

export function category(project: Project) {
  const text = `${project.title} ${project.slug} ${project.tech.join(" ")}`;
  if (project.tech.some((tech) => /^(UXデザイン|体験デザイン|プロダクトデザイン)$/.test(tech))) return "design";
  if (isTsudowa(project) || /Web|Next|アプリ|React/i.test(text)) return "app";
  if (/ゲーム|Game|Unity|パズル|puzzle|minesweeper/i.test(text)) return "game";
  return "system";
}
const filters = {
  all: { label: "すべて", Icon: Grid2X2 },
  app: { label: "アプリ・Web", Icon: AppWindow },
  game: { label: "ゲーム", Icon: Gamepad2 },
  system: { label: "システム", Icon: Terminal },
  design: { label: "デザイン", Icon: Shapes },
} satisfies Record<ProjectFilter, { label: string; Icon: typeof Grid2X2 }>;

function ProjectVisual({ project }: { project: Project }) {
  const mobile = isTsudowa(project);
  const screenshots = project.screenshotUrls ?? [];
  if (!screenshots.length) return null;
  return <div className={`project-visual ${mobile ? "app-visual" : "image-visual"}`}>
    {(mobile ? screenshots.slice(0, 2) : screenshots.slice(0, 1)).map((url, index) => mobile
      ? <Image key={`${url}-${index}`} src={url} alt="" width={1179} height={2556} sizes="120px" unoptimized={!url.startsWith("/")} className="phone-screen" />
      : <Image key={url} src={url} alt="" fill sizes="(max-width: 640px) 92vw, (max-width: 1020px) 45vw, 380px" unoptimized={!url.startsWith("/")} className="work-screenshot" />)}
  </div>;
}

export default function ProjectList({ projects }: { projects: Project[] }) {
  const [filter, setFilter] = useState<ProjectFilter>("all");
  const visible = projects.filter((project) => filter === "all" || category(project) === filter);
  return <>
    <div className="works-toolbar"><div className="work-filters" role="group" aria-label="制作物の分類">{(Object.keys(filters) as ProjectFilter[]).map((value) => {
      const { label, Icon } = filters[value];
      return <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}><Icon size={16} aria-hidden="true" /><span>{label}</span></button>;
    })}</div><span className="work-count" aria-live="polite">{visible.length}件</span></div>
    <div className="works-grid">{visible.map((project) => {
      const { label, Icon } = filters[category(project)];
      const status = isOrbisult(project) ? "公開中" : isTsudowa(project) ? "公開準備中" : null;
      const titleId = `work-${project.slug}`;
      return <article className="work-item" key={project.slug}>
        <Link className="work-link" href={`/projects/${encodeURIComponent(project.slug)}`} aria-labelledby={titleId}>
          <div className="work-summary">
            <div className="work-meta"><span className="work-kind"><Icon size={15} aria-hidden="true" />{label}</span>{status && <span className={`work-status${isOrbisult(project) ? " work-status-live" : ""}`}>{status}</span>}</div>
            <h3 id={titleId}><span>{project.title}</span><ArrowUpRight className="work-arrow" size={21} aria-hidden="true" /></h3>
            <div className="work-description"><p>{project.description}</p><div className="work-tech">{project.tech.slice(0, 4).map((tech, index) => <span key={`${tech}-${index}`}>{tech}</span>)}</div></div>
          </div>
          <ProjectVisual project={project} />
        </Link>
      </article>;
    })}</div>
    {visible.length === 0 && <p className="empty-works">この分類の制作物はありません。</p>}
  </>;
}
