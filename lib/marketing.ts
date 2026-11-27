/** Advisory presentation context only. Never used for authorization or payment decisions. */
export const businessEntries = [
  { context: "start", title: "Start a Business", icon: "spark", short: "", description: "Have a trade, a craft, a skill or a side hustle? Turn it into something more." },
  { context: "online", title: "Get Your Business Online", icon: "window", short: "You already do the work. We'll help you get noticed.", description: "Run a small business? Give it a professional home online." },
  { context: "grow", title: "Grow Your Business", icon: "growth", short: "More visibility. More opportunity.", description: "Reach new customers and give your business another way to be discovered." },
] as const;
export type BusinessEntryContext = (typeof businessEntries)[number]["context"];
export const registrationPath = "/register";
export const onboardingContextKey = "jf:onboarding-entry:v1";
export function validEntryContext(value: unknown): BusinessEntryContext | undefined {
  return typeof value === "string" ? businessEntries.find(entry => entry.context === value)?.context : undefined;
}
export function registrationHref(context: BusinessEntryContext): string {
  return registrationPath + "?entry=" + context;
}
