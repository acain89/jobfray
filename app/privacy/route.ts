import {siteOrigin} from "@/lib/site";
/** Compatibility for old bookmarks; policy content retains one authoritative home. */
export function GET(){return Response.redirect(new URL("/terms#privacy",siteOrigin),308);}
