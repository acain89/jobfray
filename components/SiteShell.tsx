import { AccountNavigation } from "./AccountNavigation";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { InstallApp } from "./InstallApp";
import { siteOrigin } from "@/lib/site";
import {policyLinks} from "@/lib/domain/policy-links";
export function SiteHeader() {
  return <header className="site-header"><svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}><defs><filter id="jf-charcoal" colorInterpolationFilters="sRGB"><feComponentTransfer><feFuncR type="linear" slope="0.86637931" intercept="0.13362069"/><feFuncG type="linear" slope="0.95384615" intercept="0.04615385"/><feFuncB type="linear" slope="0.87128713" intercept="0.12871287"/></feComponentTransfer></filter></defs></svg><div className="container header-inner"><Link className="wordmark" href="/" aria-label="JobFray home"><Image src="/jf-icon-192.png" width={40} height={40} alt="" unoptimized />JobFray<span aria-hidden="true">.</span></Link><nav className="public-header-actions" aria-label="Account navigation"><AccountNavigation/><InstallApp canonicalHost={new URL(siteOrigin).hostname} /></nav></div></header>;
}
export function SiteFooter() {
  return <footer className="site-footer"><div className="container footer-inner"><p>JobFray</p><nav aria-label="Footer navigation"><Link href={policyLinks().terms}>Terms</Link><Link href={policyLinks().privacy}>Privacy</Link><Link href="/account">Account management</Link></nav><div className="footer-support"><a href="mailto:helpdesk@rentfray.com">helpdesk@rentfray.com</a><p>Different company. Same people.</p></div></div></footer>;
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
