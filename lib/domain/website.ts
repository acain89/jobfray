import { InputError } from "./validation";
const INFRA = new Set(["www","app","api","admin","auth","find","mail","support","dashboard","sites","localhost"]);
const RESERVED = new Set([...INFRA,"jobfray","job-fray","rentfray","rentfraylite","official","security","billing","payments","checkout","login","register","account","accounts","help","helpdesk","notifications","status","cdn","assets","static","media","worker","workers","edge","smtp","imap","pop","ftp","autodiscover","autoconfig","webmail","ns1","ns2","dns","ssl","certificate","abuse","postmaster","root","system"]);
export function slugFormat(value:string):boolean {return /^[a-z][a-z0-9-]{1,38}[a-z0-9]$/.test(value);}
export function normalizeSlug(value:string):string {const slug=value.toLowerCase();if(!slugFormat(slug))throw new InputError("Choose a website name with 3-40 letters, numbers or hyphens");return slug;}
export function availableSlug(value:string):string {const slug=normalizeSlug(value);if(slug.startsWith("xn--")||RESERVED.has(slug)||/^(?:jobfray|rentfray|admin|support|security|official)-/.test(slug))throw new InputError("Choose another website name; this name is reserved");return slug;}
/** Historical valid names remain routable; infrastructure labels never route to tenants. */
export function hostSlug(authority:string,base="jobfray.com"):string|null {
 if(!/^[a-z0-9.-]+(?::443)?$/i.test(authority))return null;
 const host=authority.toLowerCase().replace(/:443$/,"");if(!host.endsWith("."+base))return null;
 const slug=host.slice(0,-base.length-1);return slugFormat(slug)&&!INFRA.has(slug)?slug:null;
}
/** Local previews deliberately retain path routing. Never accepts an external origin override. */
export function websiteUrl(slug:string,localOrigin?:string):string {
 const name=normalizeSlug(slug);
 if(localOrigin){const origin=new URL(localOrigin);if(["localhost","127.0.0.1","[::1]"].includes(origin.hostname)&&["http:","https:"].includes(origin.protocol)&&!origin.username&&!origin.password)return origin.origin+"/sites/"+name;}
 return "https://"+name+".jobfray.com";
}
/** Conservative deterministic checks, not a guarantee against obfuscation or image text. */
export function unsafePublicText(value:string,privateAddress?:string):boolean {
 const text=value.normalize("NFKC");
 return /[<>]|[-+]?\d{1,2}\.\d{3,}\s*[,; ]\s*[-+]?\d{1,3}\.\d{3,}|(?:https?:\/\/|www\.|mailto:|tel:)|[\w.+-]+\s*@\s*[\w.-]+\.[a-z]{2,}|\b[a-z0-9-]+\.(?:[a-z]{2,24})\b|\b\d{3}[- .]\d{4}\b|(?:\+?\d[\s().-]*){10,15}|\b(?:call|text|email|whatsapp|telegram|instagram|facebook|dm)\s+(?:me|us|at|@)|\b\d{1,6}\s+[a-z0-9 .'-]{1,60}\s(?:street|st|road|rd|lane|ln|avenue|ave|drive|dr|court|ct|boulevard|blvd)\b/i.test(text)||(!!privateAddress&&privateAddress.trim().length>5&&text.toLowerCase().includes(privateAddress.trim().toLowerCase()));
}
export function publicText(value:string,privateAddress?:string):string {if(unsafePublicText(value,privateAddress))throw new InputError("Keep contact details, addresses, links and HTML out of public text. Contact is shared after a confirmed booking.");return value;}
export function safePublicText(value:string,fallback:string,privateAddress?:string):string {return unsafePublicText(value,privateAddress)?fallback:value;}

/** Shared safe content projection for draft previews and published websites. */
export function safeWebsiteContent(source:import("../core/model").WebsiteContent,privateAddress?:string):import("../core/model").WebsiteContent {
 return {...source,headline:safePublicText(source.headline,"Welcome",privateAddress),description:safePublicText(source.description,"Discover our services.",privateAddress),testimonials:source.testimonials.filter(t=>t.text!=="Add the genuine testimonial"&&![t.name,t.text].some(v=>safePublicText(v,"",privateAddress)===""))};
}
