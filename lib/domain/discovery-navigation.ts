const KEYS=["q","zip","fulfillment","licensed","insured","available"] as const;
/** Relative allowlist only: no external return URL and no precise geolocation in worker links. */
export function discoveryCriteria(input:URLSearchParams){const safe=new URLSearchParams();for(const key of KEYS){const v=input.get(key);if(v&&v.length<=120)safe.set(key,v);}for(const key of ["lat","lon"]){const v=input.get(key);if(v&&Number.isFinite(Number(v)))safe.set(key,Number(v).toFixed(2));}return safe.toString();}
export function searchReturnPath(value:string|null){if(!value||value.length>1000)return "/find";return "/find?"+discoveryCriteria(new URLSearchParams(value));}
