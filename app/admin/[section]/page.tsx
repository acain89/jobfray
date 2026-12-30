import {notFound} from "next/navigation";
export default async function SectionPage({params}:{params:Promise<{section:string}>}){const {section}=await params;if(!["overview","businesses","bookings","financials","reviews","support","system"].includes(section))notFound();return null;}
