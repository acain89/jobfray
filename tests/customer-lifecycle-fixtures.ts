import {modernAppointmentFixture} from "./appointment-fixtures";
import {MemoryRepository,TABLES,type Repository} from "../lib/core/repository";
import {MockPaymentAdapter} from "../lib/core/providers";
import {BookingService} from "../lib/core/booking";
import {bookingAcceptance} from "../lib/policies/booking-consent";
import {input,now} from "./provider-fixtures";
import {saveOffering} from "../lib/core/business";
import {AbuseProtection} from "../lib/core/abuse";
import {SandboxBotVerifier} from "../lib/integrations/turnstile";
import {QuoteService} from "../lib/core/quotes";
import {createRequestCapability} from "../lib/core/request-capability";
import {uploadImage} from "../lib/core/media";
import sharp from "sharp";
import {randomUUID} from "node:crypto";
export const key="synthetic-confirmation-signing-key-123456789",password="Synthetic secure password 42!";
const base=modernAppointmentFixture(new MemoryRepository(),{kind:"FIXED",cents:3000});
export async function lifecycleFixture(target?:Repository){if(target)return modernAppointmentFixture(target,{kind:"FIXED",cents:3000});const original=await base,repo=new MemoryRepository();await original.repo.transaction([],async tx=>{for(const table of TABLES)for(const row of await tx.find(table,{}))await repo.transaction([],t=>t.put(table,row));});const payments=new MockPaymentAdapter(key),service=new BookingService(repo,original.geo,payments,key);return {...original,repo,payments,service,business:(await repo.transaction([],tx=>tx.get("businesses",original.business.id)))!,resource:(await repo.transaction([],tx=>tx.get("resources",original.resource.id)))!,offering:(await repo.transaction([],tx=>tx.get("offerings",original.offering.id)))!};}
export async function booked(){const f=await lifecycleFixture(),r=await f.service.checkout(input(f),f.capability,"lifecycle",now,"synthetic-browser-capability-binding"),intent=await f.service.intent(r.requestId,r.confirmationToken,now,bookingAcceptance()),event=f.payments.event(intent);await f.service.paymentEvent(event.payload,event.signature,now);return {...f,r,request:(await f.repo.transaction([],tx=>tx.get("requests",r.requestId)))!};}
export async function quoteFixture(target?:Repository){const f=await lifecycleFixture(target);await saveOffering(f.repo,f.owner.token,f.business.id,f.offering.id,{name:f.offering.name,description:f.offering.description,active:true,resourceId:f.resource.id,photos:[],configurations:f.offering.configurations.map(c=>({...c,price:{kind:"QUOTE_REQUIRED"}}))},now);const abuse=new AbuseProtection(f.repo,"synthetic-customer-identity-key-".repeat(3),new SandboxBotVerifier()),browser=abuse.identity.read(abuse.identity.issue(now),now),service=new BookingService(f.repo,f.geo,f.payments,key,"v1",{},true,abuse),quotes=new QuoteService(f.repo,f.geo,service,abuse,key),capability=(await createRequestCapability(f.repo,f.business.id,browser,now)).capability;
 const submit=async(suffix="")=>{const currentBrowser=suffix?abuse.identity.read(abuse.identity.issue(now),now):browser,currentCapability=suffix?(await createRequestCapability(f.repo,f.business.id,currentBrowser,now)).capability:capability;const photo=await uploadImage(f.repo,{businessId:f.business.id,kind:"QUOTE",capability:currentCapability,browser:currentBrowser,bytes:await sharp({create:{width:10,height:10,channels:3,background:"white"}}).png().toBuffer(),contentType:"image/png"},now);return quotes.submit(currentBrowser,"synthetic-ip",{businessId:f.business.id,offeringId:f.offering.id,name:"Synthetic customer",email:suffix?"customer."+suffix+"@example.test":"customer@example.test",phone:suffix?"+15125550125":"+15125550124",address:"",description:"Repair my fence",photos:[photo.id],fulfillment:"STOREFRONT",idempotencyKey:randomUUID(),capability:currentCapability,turnstileToken:"local-pass:"+randomUUID()},now);};return {...f,quotes,submit,browser,quoteBooking:service};}
export {now,input};
