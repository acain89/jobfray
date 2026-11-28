import { headers } from "next/headers";
import { pageMetadata } from "@/lib/site";
import { hostSlug } from "@/lib/domain/website";
import BusinessSitePage, { generateMetadata as businessMetadata } from "./sites/[slug]/page";
import PlatformLanding from "@/components/PlatformLanding";
async function tenant(){return hostSlug((await headers()).get("host")??"",process.env.JOBFRAY_BASE_HOST??"jobfray.com");}
export async function generateMetadata(){const slug=await tenant();return slug?businessMetadata({params:Promise.resolve({slug})}):pageMetadata("A professional home for what you do","Create a professional business website or discover talented people and small businesses near you.","/");}
export default async function HomePage(){const slug=await tenant();return slug?BusinessSitePage({params:Promise.resolve({slug})}):<PlatformLanding/>;}
