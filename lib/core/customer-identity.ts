import { createHmac,randomBytes,timingSafeEqual } from "node:crypto";
import { AppError } from "./validation";
export const CUSTOMER_DAYS=90;
export class CustomerIdentity {
 constructor(private key:string){if(key.length<32||key.trim()!==key)throw new Error("Customer identification key must contain at least 32 characters");}
 digest(purpose:string,value:string){return createHmac("sha256",this.key).update("jf-customer-v1:"+purpose+":"+value).digest("hex");}
 issue(now:Date,id=randomBytes(32).toString("base64url")){if(!/^[A-Za-z0-9_-]{32,80}$/.test(id))throw new Error("Invalid browser identifier");const expiry=now.getTime()+CUSTOMER_DAYS*86400000,payload="v1."+id+"."+expiry;return payload+"."+this.digest("cookie",payload);}
 read(raw:string|undefined,now:Date){if(!raw||raw.length>256)throw new AppError("Refresh this page before submitting your request.",403);const parts=raw.split(".");if(parts.length!==4||parts[0]!=="v1"||!/^[A-Za-z0-9_-]{32,80}$/.test(parts[1]!)||!/^\d{13}$/.test(parts[2]!)||!/^[a-f0-9]{64}$/.test(parts[3]!))throw new AppError("Refresh this page before submitting your request.",403);const expiry=Number(parts[2]);const expected=this.digest("cookie",parts.slice(0,3).join("."));if(!timingSafeEqual(Buffer.from(expected),Buffer.from(parts[3]!))||expiry<=now.getTime()||expiry>now.getTime()+CUSTOMER_DAYS*86400000+30000)throw new AppError("Refresh this page before submitting your request.",403);return parts[1]!;}
}
export function customerCookieOptions(production:boolean){return {httpOnly:true,secure:production,sameSite:"lax" as const,path:"/",maxAge:CUSTOMER_DAYS*86400};} // Deliberately no Domain: __Host- prevents sibling-domain cookie injection.
