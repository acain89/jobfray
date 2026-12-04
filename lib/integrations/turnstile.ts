import { AppError } from "../core/validation";
export interface BotVerifier { verify(token:string,action:string,now:Date,expectedHostname?:string):Promise<void> }
export class TurnstileVerifier implements BotVerifier {
 constructor(private secret:string,private hostname="jobfray.com",private transport:typeof fetch=fetch){}
 async verify(token:string,action:string,now:Date,expectedHostname=this.hostname){
  if(!this.secret||/^[123]x0{8}/.test(this.secret))throw new AppError("Security verification is unavailable. Please retry later.",503);
  let value:unknown;
  try{const response=await this.transport("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:this.secret,response:token}),signal:AbortSignal.timeout(8000),redirect:"error"});if(!response.ok)throw Error();const text=await response.text();if(text.length>12000)throw Error();value=JSON.parse(text);}catch{throw new AppError("Security verification is unavailable. Please retry later.",503);}
  if(!value||typeof value!=="object")throw new AppError("Security check failed. Please retry.",403);
  const v=value as Record<string,unknown>,time=typeof v.challenge_ts==="string"?Date.parse(v.challenge_ts):NaN;
  if(v.success!==true||v.hostname!==expectedHostname||v.action!==action||!Number.isFinite(time)||time>now.getTime()+30000||time<=now.getTime()-300000)throw new AppError("Security check expired or failed. Please retry.",403);
 }
}
/** Selected only by the existing explicit loopback sandbox gate; never by production configuration. */
export class SandboxBotVerifier implements BotVerifier {
 async verify(token:string){if(!/^local-pass:[a-f0-9-]{36}$/.test(token))throw new AppError("Security check failed. Please retry.",403);}
}
