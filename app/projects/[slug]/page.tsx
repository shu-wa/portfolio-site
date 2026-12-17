/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import { getPublicProject } from "../../../lib/projects";
import { isOrbisult, isTsudowa } from "../../../lib/project-public";
import { validSlug } from "../../../lib/project-input";
import { restaurantContribution } from "../../../data/profile";
import orbisult from "../../../data/orbisult.json";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!validSlug(slug)) return { title: "Not Found" };
  const project = await getPublicProject(slug);
  if (!project) return { title: "Not Found" };
  return { title: project.title, description: project.description };
}

export default async function ProjectDetail({ params }: Props) {
  const { slug } = await params;
  if (!validSlug(slug)) notFound();
  const project = await getPublicProject(slug);
  if (!project) notFound();
  const product = isTsudowa(project);
  const liveProduct = isOrbisult(project);
  const contribution = project.slug === restaurantContribution.slug ? restaurantContribution : null;
  const sections = [
    { id: "features", title: "主な機能", items: project.features },
    { id: "changes", title: contribution ? "授業後の保守改修" : "修正した点", items: project.problems },
    { id: "learnings", title: "学んだこと", items: project.learnings },
    { id: "future", title: "今後", items: project.future },
  ].filter((section) => section.items.length);
  const mediaTitle = contribution ? "保守版の実行結果" : "画面・デモ";
  const designTitle = contribution ? "保守版の設計" : "設計の工夫";
  const hasMedia = Boolean(project.screenshotUrls?.length || project.demoVideoUrl);
  const contents = [
    ...(project.overview ? [{ id: "overview", title: "概要" }] : []),
    ...(contribution ? [{ id: "contribution", title: "制作体制・担当" }] : []),
    ...(hasMedia ? [{ id: "media", title: mediaTitle }] : []),
    ...sections,
    ...(project.designDecisions.length ? [{ id: "design", title: designTitle }] : []),
  ];
  const embed = youtubeEmbed(project.demoVideoUrl ?? "");
  const links = (liveProduct ? [
    { url: project.demoUrl, label: "Web版を使う" },
    { url: orbisult.appStoreUrl, label: "App Store" },
    { url: orbisult.websiteUrl, label: "公式サイト" },
  ] : [{ url: project.githubUrl, label: "GitHub" }, { url: project.demoUrl, label: "デモを開く" }]).filter((link) => link.url);
  return <><SiteHeader /><main id="main-content" className="detail-main">
    <section className="section-pad detail-intro"><Link href="/#projects" className="back-link"><ArrowLeft size={17} aria-hidden="true" />制作物一覧へ</Link>
      <h1 className="detail-title">{project.title}</h1><p className="detail-description">{project.description}</p>
      {(product || liveProduct) && <span className="product-note">{liveProduct ? "公開中" : "公開準備中"}</span>}
      {project.tech.length > 0 && <div className="work-tech">{project.tech.map((tech, index) => <span key={`${tech}-${index}`}>{tech}</span>)}</div>}
      {links.length > 0 && <div className="detail-links">{links.map((link, index) => <a key={link.label} href={link.url} target="_blank" rel="noopener noreferrer" className={index === 0 ? "action-link" : "action-link action-secondary"}>{link.label}<ArrowUpRight size={17} aria-hidden="true" /></a>)}</div>}
    </section>
    <div className={`section-pad detail-layout${contents.length > 1 ? " detail-with-contents" : ""}`}>
      {contents.length > 1 && <nav className="detail-contents" aria-label="作品ページの目次">
        <p>目次</p>
        <ul>{contents.map(({ id, title }) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ul>
      </nav>}
      <div className="detail-body">
      {project.overview && <section id="overview" className="detail-overview"><h2>概要</h2><p>{project.overview}</p></section>}
      {contribution && <section id="contribution" className="project-contribution detail-section" aria-labelledby="contribution-title"><h2 id="contribution-title">制作体制・担当</h2><dl>{[
        { label: "制作形式", value: contribution.format },
        { label: "制作期間", value: contribution.duration },
        { label: "担当", value: contribution.role },
      ].map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p>{contribution.coordination}</p></section>}
      {hasMedia && <section id="media" className="detail-section"><h2>{mediaTitle}</h2>
        {contribution && <p>架空データを使った検索・注文と売上確認の実行結果です。</p>}
        {Boolean(project.screenshotUrls?.length) && <div className={`detail-media${product ? " mobile-media" : ""}`}>{project.screenshotUrls?.map((url, index) => <a href={url} target="_blank" rel="noopener noreferrer" key={`${url}-${index}`} aria-label={`${project.title} 画面${index + 1}を原寸で開く`}><img src={url} alt={`${project.title}の画面 ${index + 1}`} width={product ? 1179 : undefined} height={product ? 2556 : undefined} loading="lazy" /></a>)}</div>}
        {project.demoVideoUrl && (embed ? <iframe className="detail-video" src={embed} title={`${project.title} デモ映像`} loading="lazy" allow="fullscreen; picture-in-picture" sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : <video className={`detail-video${liveProduct ? " detail-video-portrait" : ""}`} src={project.demoVideoUrl} aria-label={`${project.title} 紹介映像`} poster={liveProduct ? "/images/orbisult/intro-poster.webp" : undefined} controls playsInline preload="none" />)}
      </section>}
      {sections.map((section) => <section id={section.id} className="detail-section" key={section.id}><h2>{section.title}</h2><ul>{section.items.map((item, index) => <li key={index}>{item}</li>)}</ul></section>)}
      {project.designDecisions.length > 0 && <section id="design" className="detail-section"><h2>{designTitle}</h2>{project.designDecisions.map((decision, index) => <article className="decision" key={index}><h3>{decision.title}</h3><dl>{[{ title: "何をしたか", text: decision.what }, { title: "なぜそうしたか", text: decision.why }, { title: "どう変わったか", text: decision.effect }].filter(({ text }) => text).map((item) => <div key={item.title}><dt>{item.title}</dt><dd>{item.text}</dd></div>)}</dl></article>)}</section>}
      </div>
    </div>
  </main><SiteFooter /></>;
}

function youtubeEmbed(value: string) {
  try {
    const url = new URL(value);
    const hosts = ["www.youtube.com", "youtube.com", "m.youtube.com", "youtu.be"];
    if (!hosts.includes(url.hostname)) return "";
    const id = url.hostname === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v");
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : "";
  } catch { return ""; }
}
