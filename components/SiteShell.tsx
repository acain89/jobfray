import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { InstallApp } from "./InstallApp";
import { siteOrigin } from "@/lib/site";
export function SiteHeader() {
  return <header className="site-header"><div className="container header-inner"><Link className="wordmark" href="/" aria-label="JobFray home"><Image src="/jf-icon-192.png" width={40} height={40} alt="" unoptimized />JobFray<span aria-hidden="true">.</span></Link><nav className="public-header-actions" aria-label="Account navigation"><Link href="/login">Sign in</Link><InstallApp canonicalHost={new URL(siteOrigin).hostname} /></nav></div></header>;
}
export function SiteFooter() {
  return <footer className="site-footer"><div className="container footer-inner"><p>JobFray</p><nav aria-label="Footer navigation"><Link href="/terms">Terms</Link><Link href="/terms#privacy">Privacy</Link></nav><div className="footer-support"><a href="mailto:helpdesk@rentfray.com">helpdesk@rentfray.com</a><p>Different company. Same people.</p></div></div></footer>;
}
export function PageIntro({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="page-intro">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <div className="lede">{children}</div>
    </div>
  );
}
