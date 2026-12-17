"use client";

import Link from "next/link";
import { ArrowUpRight, GitBranch, Menu, X } from "lucide-react";
import { useRef } from "react";

const links = [
  { name: "制作物一覧", href: "/#projects" },
  { name: "プロフィール", href: "/#about" },
  { name: "私の強み", href: "/#mindset" },
  { name: "ミニ体験", href: "/#lab" },
  { name: "お問い合わせ", href: "/#contact" },
];

export default function SiteHeader() {
  const dialog = useRef<HTMLDialogElement>(null);
  function close() { dialog.current?.close(); document.body.style.overflow = ""; }
  return <>
    <header className="site-header section-pad">
      <Link className="brand" href="/#top" aria-label="玉木秀杷 トップへ"><span className="brand-mark" aria-hidden="true">ST</span><span>玉木 秀杷</span></Link>
      <nav className="desktop-nav" aria-label="メインナビゲーション">
        {links.map((link) => <Link key={link.name} href={link.href}>{link.name}</Link>)}
      </nav>
      <div className="header-tools">
        <a className="header-github github-profile-link" href="https://github.com/shu-wa" target="_blank" rel="noopener noreferrer" title="GitHubプロフィールを新しいタブで開く"><GitBranch size={19} aria-hidden="true" /><span>GitHub</span><ArrowUpRight size={14} aria-hidden="true" /></a>
        <button className="icon-button menu-toggle" aria-controls="site-menu" aria-label="メニューを開く" title="メニュー" onClick={() => { dialog.current?.showModal(); document.body.style.overflow = "hidden"; }}><Menu size={22} aria-hidden="true" /></button>
      </div>
    </header>
    <dialog ref={dialog} id="site-menu" aria-label="サイトメニュー" className="menu-dialog" onCancel={(event) => { event.preventDefault(); close(); }} onClose={() => { document.body.style.overflow = ""; }}>
      <div className="menu-top"><span className="brand"><span className="brand-mark" aria-hidden="true">ST</span><span>玉木 秀杷</span></span><button className="icon-button" aria-label="メニューを閉じる" onClick={close}><X aria-hidden="true" /></button></div>
      <nav aria-label="モバイルナビゲーション">{links.map((link) => <Link key={link.name} href={link.href} onClick={close}><span>{link.name}</span><ArrowUpRight aria-hidden="true" /></Link>)}</nav>
    </dialog>
  </>;
}
