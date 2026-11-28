import { pageMetadata } from "@/lib/site";
import { businessEntries, validEntryContext } from "@/lib/marketing";
import { RegistrationContext } from "@/components/RegistrationContext";
import { AuthForm } from "@/components/core/AuthForm";
export const metadata = pageMetadata("Create your free account", "Secure business access for your free JobFray website.", "/register");
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const context = validEntryContext((await searchParams).entry);
  const label = businessEntries.find(entry => entry.context === context)?.title;
  return <><RegistrationContext {...(context ? { entry: context } : {})} /><AuthForm mode="register" {...(label ? { entryLabel: label } : {})} {...(context ? { entry: context } : {})} /></>;
}
