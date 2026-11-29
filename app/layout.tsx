import { connection } from "next/server";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/SiteShell";
import { siteOrigin } from "@/lib/site";
import "./globals.css";
export const metadata: Metadata = {
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: "JobFray", statusBarStyle: "default" },
    icons: { icon: [{url:"/favicon.ico",sizes:"32x32",type:"image/x-icon"},{url:"/jf-icon-192.png",sizes:"192x192",type:"image/png"}], apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }] },
    metadataBase: new URL(siteOrigin),
    title: {
        default: "JobFray | Local services. Free worker websites.",
        template: "%s | JobFray",
    },
    description: "Find independent local workers or create your free service business website. Free for workers. Free to search. Just $3 to book.",
    robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#ACE1AF" };
export default async function RootLayout({ children }: {
    children: ReactNode;
}) {
    await connection();
    return (<html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="container main-content">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>);
}
