import Link from "next/link";
import type { ReactNode } from "react";
import { InstallApp } from "./InstallApp";
import { siteOrigin } from "@/lib/site";
export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link className="wordmark" href="/" aria-label="JobFray home">
          JobFray<span aria-hidden="true">.</span>
        </Link>
        <nav aria-label="Main navigation">
          <Link href="/find">Find a business</Link>
          <Link href="/for-businesses">For businesses</Link>
          <Link href="/login">Business sign in</Link>
          <Link href="/how-it-works">How it works</Link>
          <InstallApp canonicalHost={new URL(siteOrigin).hostname} />
        </nav>
      </div>
    </header>
  );
}
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <p>JobFray / Local businesses, direct connections.</p>
        <Link href="/how-it-works">About fees and payments</Link>
        <Link href="/terms">Draft Terms and privacy</Link>
      </div>
    </footer>
  );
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
