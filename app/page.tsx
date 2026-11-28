import { headers } from "next/headers";
import { pageMetadata } from "@/lib/site";
import { hostSlug } from "@/lib/domain/website";
import BusinessSitePage, { generateMetadata as businessMetadata } from "./sites/[slug]/page";
import PlatformLanding from "@/components/PlatformLanding";
async function tenant(){return hostSlug((await headers()).get("host")??"",process.env.JOBFRAY_BASE_HOST??"jobfray.com");}
export async function generateMetadata(){const slug=await tenant();return slug?businessMetadata({params:Promise.resolve({slug})}):pageMetadata("Find local workers. Get your free website.","Free for workers. Free to search. Just $3 to book. Find independent local service providers or create your free professional website.","/");}
export default async function HomePage(){const slug=await tenant();return slug?BusinessSitePage({params:Promise.resolve({slug})}):<PlatformLanding/>;}
