import type { Metadata } from "next";
import {publicIndexingAllowed,PUBLIC_MARKETING_PATHS} from "./domain/public-indexing";
const configured = process.env.JOBFRAY_PUBLIC_ORIGIN ?? "http://localhost:3000";
const origin = new URL(configured);
if (
  origin.username ||
  origin.password ||
  origin.search ||
  origin.hash ||
  origin.pathname !== "/" ||
  !["https:", "http:"].includes(origin.protocol) ||
  (origin.protocol !== "https:" &&
    !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))
) {
  throw new Error(
    "JOBFRAY_PUBLIC_ORIGIN must be an HTTPS origin, or local HTTP for development",
  );
}
export const publicIndexing=publicIndexingAllowed();
export const siteOrigin = origin.origin;
export function pageMetadata(
  title: string,
  description: string,
  path: string,
): Metadata {
  return {
    title,
    description,
    robots:{index:publicIndexing&&PUBLIC_MARKETING_PATHS.some(p=>p===path),follow:publicIndexing&&PUBLIC_MARKETING_PATHS.some(p=>p===path)},
    alternates: { canonical: new URL(path, siteOrigin).toString() },
    openGraph: { type: "website", siteName: "JobFray", title, description, url: new URL(path, siteOrigin).toString(), images: [{ url: new URL("/jf-icon-512.png",siteOrigin).toString(),width:512,height:512,alt:"JobFray" }] },
    twitter: { card: "summary", title, description },
  };
}
