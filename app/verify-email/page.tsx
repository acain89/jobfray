import { pageMetadata } from "@/lib/site";
export const metadata=pageMetadata("Verify business email","Secure business access for your free JobFray website.","/verify-email");
import {EmailVerification} from "@/components/core/EmailVerification";
export default function Page(){return <EmailVerification/>;}
