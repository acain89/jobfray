import { connection } from "next/server";
import { headers } from "next/headers";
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
export const viewport: Viewport = { themeColor: "#36454F" };
export default async function RootLayout({ children }: {
    children: ReactNode;
}) {
    await connection();
    const requestHeaders=await headers(),workerSite=requestHeaders.get("x-jf-worker-site")==="1",admin=requestHeaders.get("x-jf-admin-shell")==="1";
    return (<html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {!workerSite&&!admin&&<SiteHeader />}
        <main id="main" className={admin?"admin-main":workerSite?"worker-website-main":"container main-content"}>
          {children}
        </main>
        {!workerSite&&!admin&&<SiteFooter />}
      </body>
    </html>);
}
