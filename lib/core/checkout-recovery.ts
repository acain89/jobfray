import {randomUUID} from "node:crypto";
import type {Operation} from "./model";
import type {Repository} from "./repository";
import type {CheckoutInput,PaymentAdapter,PaymentIntent,VerifiedPayment} from "./providers";
import {receiptAccess} from "./receipt-capability";
import {recordPolicyAcceptance,recordedPolicyAcceptance,bindPolicyPayment} from "./policy-consent";
import {audit} from "./security";
import {AppError} from "./validation";

const LEASE_MS=180000; // Includes the bounded discovery page budget and provider timeouts.
const REPLAY_MS=23*3600000; // Deliberately below Stripe's minimum 24-hour retention.
export const CHECKOUT_PROVIDER_SECONDS=46*60; // >=31 minutes even when initiation starts at minute 15.
export const CHECKOUT_RESOLUTION_GRACE_MS=5*60000;
type Accept=(payment:VerifiedPayment,now:Date)=>Promise<unknown>;

/** A durable request-scoped saga. Provider I/O is always outside database transactions. */
export class CheckoutRecovery {
    constructor(private repo:Repository,private provider:PaymentAdapter,private accept:Accept){}

    async start(requestId:string,token:string,now:Date,policy?:unknown):Promise<PaymentIntent>{
        const began=performance.now(),started=now.getTime();
        const businessId=await this.repo.transaction([],async tx=>(await receiptAccess(tx,token,now,requestId))?.businessId);
        if(!businessId)throw new AppError("Booking not found",404);
        const id="checkout-create:"+requestId;
        await this.repo.transaction(["tenant:"+businessId],async tx=>{
            const at=new Date(started+performance.now()-began);
            const r=await receiptAccess(tx,token,at,requestId);
            if(!r||r.mode!=="SERVICE")throw new AppError("Booking unavailable",409);
            const existing=await tx.get("operations",id);
            if(existing)return; // Never replace an uncertain attempt or its frozen parameters.
            if(r.status!=="PENDING_PAYMENT"||Date.parse(r.expiresAt)<=at.getTime())throw new AppError("This appointment hold has ended. Choose another appointment.",409);
            if((await tx.get("businesses",businessId))?.status!=="PUBLISHED")throw new AppError("This business is currently unavailable",409);
            const allocations=await tx.find("allocations",{businessId,requestId});
            const allocationAt=started+performance.now()-began;
            if(Date.parse(r.expiresAt)<=allocationAt||allocations.length!==1||allocations[0]!.status!=="HELD"||Date.parse(allocations[0]!.expiresAt??"")<=allocationAt)throw new AppError("This appointment is no longer reserved",409);
            const acceptance=policy===undefined?await recordedPolicyAcceptance(tx,r,now):await recordPolicyAcceptance(tx,r,policy,now);
            const snapshot=(await tx.find("snapshots",{businessId,requestId}))[0];
            if(!snapshot)throw new AppError("Booking information is unavailable",503);
            const base:CheckoutInput={requestId,amountCents:snapshot.platformFeeCents,currency:"USD",idempotencyKey:"jf-fee:"+requestId,policyDisclosureVersion:snapshot.policyDisclosureVersion,pricingPolicyVersion:snapshot.pricingPolicyVersion,mode:snapshot.mode,underlyingSubtotalCents:snapshot.underlyingSubtotalCents,providerExpiresAt:Math.floor(Date.parse(r.createdAt)/1000)+CHECKOUT_PROVIDER_SECONDS};
            const input=this.provider.prepare?this.provider.prepare(base):base;
            const protectUntil=new Date(input.providerExpiresAt!*1000+CHECKOUT_RESOLUTION_GRACE_MS).toISOString();
            await tx.put("allocations",{...allocations[0]!,expiresAt:protectUntil});
            await tx.put("operations",{id,businessId,kind:"CHECKOUT_CREATE",state:"PENDING",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{version:2,requestId,amountCents:input.amountCents,startedAt:now.toISOString(),policyAcceptanceId:acceptance.id,input,protectUntil,phase:"INITIATING"}});
            await audit(tx,businessId,"CHECKOUT_PREPARED","CUSTOMER_RECEIPT",now,requestId);
        });
        const result=await this.process(id,new Date(started+performance.now()-began),true);
        if(result)return result;
        throw new AppError("We are checking your payment. Check payment status before trying again.",409);
    }

    /** Cursor pages also find historical RUNNING operations whose lease was never assigned. */
    async run(now:Date,limit=5,deadline=Infinity){
        if(performance.now()>=deadline)return 0;
        const rows=await this.repo.transaction(["checkout-recovery-scan"],async tx=>{
            const cursor=await tx.get("operations","checkout-recovery-scan");
            const options={limit,ranges:[{field:"availableAt",operator:"lte" as const,value:now.toISOString()}]};
            const pendingCursor=typeof cursor?.payload.pendingAfterId==="string"?cursor.payload.pendingAfterId:undefined;
            const pending=await tx.find("operations",{kind:"CHECKOUT_CREATE",state:"PENDING"},{...options,orderBy:"availableAt"});
            const running=await tx.find("operations",{kind:"CHECKOUT_CREATE",state:"RUNNING"},{limit,ranges:[{field:"leaseUntil",operator:"lte",value:now.toISOString()}]});
            const abandoned=await tx.find("operations",{kind:"CHECKOUT_CREATE",state:"RUNNING",leaseUntil:null},{limit});
            // Adopt pending bookings directly; confirmed historical operations cannot delay recovery.
            const page=await tx.find("requests",{status:"PENDING_PAYMENT"},{limit,afterId:typeof cursor?.payload.afterId==="string"?cursor.payload.afterId:undefined});
            const legacy:Operation[]=[];
            for(const request of page){
                let old=await tx.get("operations","checkout-create:"+request.id);
                if(!old&&request.paymentIntentId){
                    const snapshot=(await tx.find("snapshots",{businessId:request.businessId,requestId:request.id},{limit:1}))[0];
                    if(snapshot){old={id:"checkout-create:"+request.id,businessId:request.businessId,kind:"CHECKOUT_CREATE",state:"PENDING",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{requestId:request.id,amountCents:snapshot.platformFeeCents,startedAt:request.createdAt,sessionId:request.paymentIntentId}};await tx.put("operations",old);}
                }
                if(old&&old.payload.version!==2)legacy.push(old);
            }
            const chosen=[...new Map([...running,...abandoned,...pending].map(op=>[op.id,op])).values()].slice(0,limit);
            const visitedPending=chosen.filter(op=>op.state==="PENDING");
            await tx.put("operations",{id:"checkout-recovery-scan",businessId:null,kind:"CHECKOUT_RECOVERY_SCAN",state:"DONE",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{afterId:page.length?page.at(-1)!.id:"",pendingAfterId:visitedPending.at(-1)?.id??pendingCursor??""}});
            return [...new Map([...chosen,...legacy].map(op=>[op.id,op])).values()].slice(0,limit);
        });
        const began=performance.now();
        let attempted=0;for(const row of rows){if(performance.now()-began>45000||performance.now()>=deadline)break;await this.process(row.id,new Date(now.getTime()+performance.now()-began),false);attempted++;}
        await this.repo.transaction(["checkout-recovery-health"],async tx=>{
            const overdue=(await tx.find("operations",{kind:"CHECKOUT_CREATE",state:"PENDING"},{limit:1,ranges:[{field:"availableAt",operator:"lte",value:new Date(now.getTime()-120000).toISOString()}]}))[0];
            await tx.put("operations",{id:"checkout-recovery-health",businessId:null,kind:"CHECKOUT_HEALTH",state:overdue?"FAILED":"DONE",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{failure:overdue?"CHECKOUT_RECOVERY_BACKLOG":null,checkedAt:now.toISOString()}});
        });
        return attempted;
    }
    async recoverRequest(requestId:string,now:Date){await this.process("checkout-create:"+requestId,now,false);}

    private input(op:Operation):CheckoutInput {
        const value=op.payload.input;
        if(!value||typeof value!=="object"||Array.isArray(value))throw new AppError("Checkout recovery requires review",409);
        const input=value as CheckoutInput;
        if(input.requestId!==op.payload.requestId||input.idempotencyKey!=="jf-fee:"+input.requestId||!Number.isSafeInteger(input.amountCents)||input.amountCents!==op.payload.amountCents||input.currency!=="USD"||!Number.isSafeInteger(input.providerExpiresAt))throw new AppError("Invalid checkout recovery record",409);
        return input;
    }

    private async process(id:string,now:Date,customer:boolean):Promise<PaymentIntent|null>{
        const began=performance.now(),started=now.getTime();
        const refresh=()=>{now=new Date(started+performance.now()-began);};
        const found=await this.repo.transaction([],tx=>tx.get("operations",id));
        if(!found?.businessId)return null;
        const job=await this.repo.transaction(["tenant:"+found.businessId],async tx=>{
            let op=await tx.get("operations",id);
            if(!op)return null;
            const r=await tx.get("requests",String(op.payload.requestId));
            if(!r)return null;
            if(r.confirmedAt||r.payment!=="CREATED"){
                if(op.state!=="DONE")await tx.put("operations",{...op,state:"DONE",leaseUntil:null,payload:{...op.payload,phase:r.confirmedAt?"PAID":"RECOVERY"}});
                return null;
            }
            if(op.payload.version!==2){
                // Legacy records did not freeze the exact POST. Recover by discovery only.
                const snapshot=(await tx.find("snapshots",{businessId:r.businessId,requestId:r.id}))[0];
                if(!snapshot)return null;
                const input:CheckoutInput={requestId:r.id,amountCents:snapshot.platformFeeCents,currency:"USD",idempotencyKey:"jf-fee:"+r.id,providerExpiresAt:Math.floor(Date.parse(r.createdAt)/1000)+3600};
                const protectUntil=new Date(input.providerExpiresAt!*1000+CHECKOUT_RESOLUTION_GRACE_MS).toISOString();
                for(const a of await tx.find("allocations",{businessId:r.businessId,requestId:r.id}))if(a.status==="HELD"&&Date.parse(a.expiresAt??"")>now.getTime())await tx.put("allocations",{...a,expiresAt:protectUntil});
                op={...op,state:"PENDING",leaseUntil:null,payload:{...op.payload,version:2,legacy:true,input,protectUntil,phase:"VERIFYING",...(r.paymentIntentId?{sessionId:r.paymentIntentId}:{})}};
            }
            if(op.state==="DONE"||op.state==="FAILED"||op.state==="RUNNING"&&op.leaseUntil&&Date.parse(op.leaseUntil)>now.getTime()||!customer&&Date.parse(op.availableAt)>now.getTime())return null;
            // Customer refreshes may resume a known session but never accelerate uncertain POST retries.
            if(customer&&!op.payload.sessionId&&op.attempts>0&&Date.parse(op.availableAt)>now.getTime())return null;
            if(Number(op.payload.failures??0)>=20){await tx.put("operations",{...op,state:"FAILED",leaseUntil:null,payload:{...op.payload,phase:"REVIEW",failure:"CHECKOUT_RETRY_LIMIT"}});await audit(tx,r.businessId,"CHECKOUT_OPERATOR_REVIEW","WORKER",now,r.id);return null;}
            const claimed:Operation={...op,state:"RUNNING",attempts:op.attempts+1,leaseToken:randomUUID(),leaseUntil:new Date(now.getTime()+LEASE_MS).toISOString()};
            await tx.put("operations",claimed);
            return {op:claimed,request:r};
        });
        if(!job)return null;
        const {op,request}=job;
        let phase="VERIFYING";
        try{
            const input=this.input(op);
            let sessionId=typeof op.payload.sessionId==="string"?op.payload.sessionId:request.paymentIntentId;
            if(!sessionId){
                let discovered:PaymentIntent|null=null;
                if(op.attempts>1||op.payload.legacy){
                    if(!this.provider.findCheckout)throw new AppError("Provider discovery is unavailable",503);
                    discovered=await this.provider.findCheckout(input,String(op.payload.startedAt));
                }
                refresh();
                if(discovered)sessionId=discovered.id;
                else {
                    const age=now.getTime()-Date.parse(String(op.payload.startedAt));
                    const mayPost=!op.payload.legacy&&age>=0&&age<REPLAY_MS&&now.getTime()<Date.parse(request.expiresAt)&&input.providerExpiresAt!*1000>=now.getTime()+1800000;
                    if(!mayPost){
                        // The first claimant has not dispatched anything yet. Unlike a reclaimed
                        // attempt, this prepared-only state proves no provider outcome is uncertain.
                        if(op.attempts===1&&op.payload.phase==="INITIATING"&&!op.payload.legacy){await this.finish(op,now,"UNPAID",true,false,"not_started");return null;}
                        // Even an old uncertain POST cannot remain payable past its absolute expiry.
                        // Only a complete successful provider scan establishes absence of payment.
                        if(this.provider.findCheckout&&op.attempts>1&&now.getTime()>Date.parse(String(op.payload.protectUntil))){await this.finish(op,now,"UNPAID",true,false,"absent");return null;}
                        throw new AppError("Payment outcome requires reconciliation",409);
                    }
                    const owned=await this.repo.transaction(["tenant:"+request.businessId],async tx=>{const current=await tx.get("operations",id);return current?.state==="RUNNING"&&current.leaseToken===op.leaseToken&&Date.parse(current.leaseUntil??"")>now.getTime();});
                    if(!owned)return null;
                    const created=await this.provider.create(input);
                    refresh();
                    sessionId=created.id;
                }
                const bound=await this.repo.transaction(["tenant:"+request.businessId],async tx=>{
                    const current=await tx.get("operations",id),r=await tx.get("requests",request.id);
                    if(!current||current.state!=="RUNNING"||current.leaseToken!==op.leaseToken||!r)return false;
                    if(r.paymentIntentId&&r.paymentIntentId!==sessionId)throw new AppError("Provider identity conflict",409);
                    await tx.put("requests",{...r,paymentIntentId:sessionId!});
                    await tx.put("operations",{...current,payload:{...current.payload,sessionId}});
                    const acceptance=typeof current.payload.policyAcceptanceId==="string"?await tx.get("audits",current.payload.policyAcceptanceId):null;
                    if(acceptance)await bindPolicyPayment(tx,r,acceptance,sessionId!,now);
                    await audit(tx,request.businessId,"CHECKOUT_IDENTITY_BOUND","WORKER",now,request.id);
                    return true;
                });
                if(!bound)return null;
            }
            if(!this.provider.inspect||!this.provider.expire||!this.provider.paid)throw new AppError("Provider reconciliation is unavailable",503);
            let state=await this.provider.inspect(sessionId,input);
            refresh();
            const business=await this.repo.transaction([],tx=>tx.get("businesses",request.businessId));
            if(!state.paid&&state.status==="open"&&(now.getTime()>=Date.parse(request.expiresAt)||business?.status!=="PUBLISHED"||request.status!=="PENDING_PAYMENT")){
                // Expiration may race settlement. Always read the authoritative result, even on error.
                // Each freshly observed open state may use a new closure attempt key: a cached
                // Stripe 500 must not prevent closure. This never creates another payable session.
                try{await this.provider.expire(sessionId,"jf-expire:"+sessionId+":"+op.leaseToken);}catch{/* fresh inspection below resolves the race */}
                state=await this.provider.inspect(sessionId,input);
                refresh();
            }
            if(state.paid){const payment=await this.provider.paid(sessionId);refresh();await this.accept(payment,now);await this.finish(op,now,"PAID",false,false,state.status);return null;}
            if(state.status==="expired"&&!state.paymentPending){await this.finish(op,now,"UNPAID",true,false,state.status);return null;}
            phase=state.status==="open"&&!state.paymentPending&&now.getTime()<Date.parse(request.expiresAt)?"PAYABLE":"VERIFYING";
            await this.finish(op,now,phase,false,false,state.status);
            // A URL alone is insufficient: the original allocation must still be secured.
            const secured=await this.repo.transaction([],async tx=>{const a=await tx.find("allocations",{businessId:request.businessId,requestId:request.id});return a.length===1&&a[0]!.status==="HELD"&&Date.parse(a[0]!.expiresAt??"")>now.getTime();});
            if(phase==="PAYABLE"&&secured&&business?.status==="PUBLISHED"&&request.status==="PENDING_PAYMENT")return {...input,id:sessionId,...(state.checkoutUrl?{checkoutUrl:state.checkoutUrl}:{})};
            return null;
        }catch{
            refresh();
            await this.finish(op,now,phase,false,true);
            return null;
        }
    }

    private async finish(op:Operation,now:Date,phase:string,unpaid:boolean,failed=false,providerStatus?:string){
        await this.repo.transaction(["tenant:"+op.businessId],async tx=>{
            const current=await tx.get("operations",op.id);
            if(!current||current.state!=="RUNNING"||current.leaseToken!==op.leaseToken)return;
            const request=await tx.get("requests",String(current.payload.requestId));
            const failures=failed?Number(current.payload.failures??0)+1:0;
            const done=unpaid||phase==="PAID";
            const review=!done&&(failures>=20||now.getTime()>=Date.parse(String(current.payload.protectUntil)));
            const delay=failed?Math.min(300000,15000*2**Math.min(failures,5)):30000;
            await tx.put("operations",{...current,state:done?"DONE":review?"FAILED":"PENDING",leaseUntil:null,availableAt:new Date(Math.min(now.getTime()+delay,phase==="PAYABLE"&&request?Date.parse(request.expiresAt):Infinity)).toISOString(),payload:{...current.payload,failures,phase:review?"REVIEW":phase,...(providerStatus?{providerStatus,lastObservedAt:now.toISOString()}:{}),...(unpaid?{quoteRetrySafe:true}:{}),...(review?{failure:"PROVIDER_OUTCOME_UNRESOLVED"}:{})}});
            if(unpaid&&request&&!request.confirmedAt&&request.payment==="CREATED"){
                await tx.put("requests",{...request,status:"EXPIRED"});
                for(const a of await tx.find("allocations",{businessId:request.businessId,requestId:request.id}))if(a.status==="HELD")await tx.put("allocations",{...a,status:"RELEASED",expiresAt:null});
            }
            if(done&&typeof current.payload.sessionId==="string"){
                const old=await tx.get("operations","checkout:"+current.payload.sessionId);
                if(old)await tx.put("operations",{...old,state:"DONE",leaseUntil:null,leaseToken:randomUUID()});
            }
            if(done||review)await audit(tx,op.businessId,"CHECKOUT_"+(review?"OPERATOR_REVIEW":phase),"WORKER",now,request?.id);
        });
    }
}
