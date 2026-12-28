import {publicDiscovery} from "@/lib/core/public-discovery";
import {runtime,applicationEnabled} from "@/lib/core/runtime";
export const dynamic="force-dynamic";
export function GET(request:Request){return publicDiscovery(request,"sitemap",process.env,async()=>{if(!applicationEnabled())throw Error("Unavailable");return (await runtime()).repo;});}
