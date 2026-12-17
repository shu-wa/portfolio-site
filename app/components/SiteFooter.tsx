import Link from "next/link";
import { ArrowUp, ArrowUpRight, LogIn } from "lucide-react";

export default function SiteFooter({ home = false }: { home?: boolean }) {
  return <footer className="site-footer section-pad">
    <Link className="brand" href="/#top"><span className="brand-mark" aria-hidden="true">ST</span><span>玉木 秀杷</span></Link>
    <div className="footer-links">
      {home && <Link href="/admin" prefetch={false}><LogIn size={15} aria-hidden="true" />管理者ログイン</Link>}
      {home
        ? <a href="#top">トップへ<ArrowUp size={16} aria-hidden="true" /></a>
        : <Link href="/#projects">制作物一覧へ<ArrowUpRight size={16} aria-hidden="true" /></Link>}
    </div>
  </footer>;
}
