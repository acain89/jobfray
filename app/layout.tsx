import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/SiteShell";
import { siteOrigin } from "@/lib/site";
import "./globals.css";
export const metadata: Metadata = {
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: "JobFray", statusBarStyle: "default" },
    icons: { icon: "/jf-icon-192.png", apple: [{ url: "/jf-icon-192.png", sizes: "192x192", type: "image/png" }] },
    metadataBase: new URL(siteOrigin),
    title: {
        default: "JobFray | A professional home for what you do",
        template: "%s | JobFray",
    },
    description: "A free professional home for your trade, craft or side hustle. Discover independent businesses, services, rentals, quotes and reservations.",
    robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#173c35" };
export default function RootLayout({ children }: {
    children: ReactNode;
}) {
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
