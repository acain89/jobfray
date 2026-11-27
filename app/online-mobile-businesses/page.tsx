import { permanentRedirect } from "next/navigation";
/** Retain existing entry links without another marketing step. */
export default function Page() { permanentRedirect("/register?entry=online"); }
