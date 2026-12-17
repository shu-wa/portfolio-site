import Image from "next/image";
import { ArrowDown, ArrowRight } from "lucide-react";
import AboutSection from "./components/AboutSection";
import ContactForm from "./components/ContactForm";
import ProjectList from "./components/ProjectList";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import CuriosityLab from "./components/CuriosityLab";
import { getPublicProjects } from "../lib/projects";
import { personalStrengths } from "../data/profile";

export default async function Home() {
  const projects = await getPublicProjects();
  return <>
    <SiteHeader />
    <main id="main-content">
      <section id="top" className="intro section-pad" aria-labelledby="intro-title">
        <div className="intro-copy">
          <p className="intro-affiliation">芝浦工業大学 デザイン工学部</p>
          <h1 id="intro-title">玉木 秀杷</h1>
          <p className="intro-concept">とりあえず、なんでもやってみる。</p>
        </div>
        <Image className="intro-portrait" src="/profile.jpg" alt="" width={1108} height={1477} sizes="(max-width: 560px) 62px, 136px" />
        <div className="intro-links">
          <a className="action-link" href="#projects">制作物を見る<ArrowDown size={17} aria-hidden="true" /></a>
          <a className="text-link" href="#about">プロフィール<ArrowRight size={16} aria-hidden="true" /></a>
        </div>
      </section>
      <section id="projects" className="works-section section-pad">
        <div className="section-title"><h2>制作物一覧</h2></div>
        <ProjectList projects={projects} />
      </section>
      <AboutSection />
      <section id="mindset" className="mindset-section section-pad">
        <div className="mindset-grid">
          <div className="mindset-statement"><h2>私の強み</h2></div>
          <div className="strength-list">{personalStrengths.map(({ title, description }) => <article className="strength-item" key={title}><h3>{title}</h3><p>{description}</p></article>)}</div>
        </div>
      </section>
      <CuriosityLab />
      <section id="contact" className="contact-section section-pad">
        <div className="contact-title" data-reveal><h2>お問い合わせ</h2></div><ContactForm />
      </section>
    </main>
    <SiteFooter home />
  </>;
}
