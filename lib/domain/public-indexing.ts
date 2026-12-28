export const PUBLIC_MARKETING_PATHS=["/","/for-businesses","/find","/booking-fee","/terms"] as const;
/** Existing opt-in remains mandatory. Sandbox, preview, and unverified releases fail closed. */
export function publicIndexingAllowed(env:Readonly<Record<string,string|undefined>>=process.env){
 if(env.JOBFRAY_PUBLIC_INDEXING_ENABLED!=="1"||env.NODE_ENV!=="production"||env.JOBFRAY_SANDBOX==="1"||env.JOBFRAY_PROVIDER_ENV!=="production"||env.JOBFRAY_RELEASE_DB_VERIFIED!=="1"||env.JOBFRAY_RELEASE_PROVIDERS_VERIFIED!=="1")return false;
 try{return new URL(env.JOBFRAY_PUBLIC_ORIGIN??"").href==="https://jobfray.com/"&&(env.JOBFRAY_BASE_HOST??"jobfray.com")==="jobfray.com";}catch{return false;}
}
