import { permanentRedirect } from "next/navigation";
/** The existing disclosures now live alongside search. */
export default function Page() { permanentRedirect("/find#fees"); }
