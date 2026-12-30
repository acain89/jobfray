import {readCalendar,limitSlotRead} from "@/lib/core/calendar-reads";
import {requireAdministrator} from "@/lib/core/operational-admin";
import {workerHealthSnapshot} from "@/lib/core/worker-health";
import {workerConfiguration} from "@/lib/core/worker-configuration";
import {deleteAccount,deleteUnverifiedAccount} from "@/lib/core/account-deletion";
import {requirePolicyAcceptance} from "@/lib/core/policy-consent";
import {keys} from "@/lib/domain/validation";
import {completeEmailVerification} from "@/lib/core/email-verification";
import {resendVerification} from "@/lib/core/security";
import {correctRegistrationEmail} from "@/lib/core/security";
import {REGISTRATION_COOKIE} from "@/lib/core/http";
import {tenantQuoteOrigin} from "@/lib/core/quote-origin";
import {automaticPublicArea,saveServiceArea} from "@/lib/core/geography-management";
import {previewSite,adoptSimplifiedSchedule,saveSimplifiedSchedule,saveServiceCategory} from "@/lib/core/business";
import {bootstrapIdentity} from "@/lib/core/session-bootstrap";
import {siteCalendar} from "@/lib/core/site-calendar";
import {validateOnboardingLocation,locationRateOperation} from "@/lib/core/onboarding-location";
import { customerResult } from "@/lib/core/customer-snapshot";
import { manageReceipt, receiptAccess, revokeReceiptVersion } from "@/lib/core/receipt-capability";
import { confirmPublicGeography } from "@/lib/core/geography-management";
import {financialReport,operationalIssues,retryOperational,retentionPlan} from "@/lib/core/operational-admin";
import { Reviews } from "@/lib/core/reviews";
import { workerJobs,archiveJob } from "@/lib/core/worker-dashboard";
import { Appointments } from "@/lib/core/appointments";
import { customerCookieOptions } from "@/lib/core/customer-identity";
import { abuseReports } from "@/lib/core/abuse";
import { normalizeSlug } from "@/lib/domain/website";
import { saveWorkerDetails } from "@/lib/core/business";
import { readOnboarding, upgradeOnboarding, saveOnboarding, prepareOnboarding, finishOnboarding, slugAvailability } from "@/lib/core/onboarding";
import { createRequestCapability } from "@/lib/core/request-capability";
import { trustedPrincipal } from "@/lib/core/edge";
import { subscribePush, unsubscribePush } from "@/lib/core/push";
import { cookies } from "next/headers";
import { runtime, applicationEnabled, requireSandbox, requireCheckout,checkoutEnabled,freeQuotesEnabled } from "@/lib/core/runtime";
import { body, response, failure, csrf, csrfResponse, COOKIE, CSRF, CONFIRMATION, REQUEST_BROWSER,QUOTE_COOKIE,QUOTE_SELECTION_COOKIE, secure, cookieValue } from "@/lib/core/http";
import { AppError, string, whole, phone, selection as parseSelection } from "@/lib/core/validation";
import { register, login, recover, consumeAccountToken, session, ownerScope, rateLimit, hash } from "@/lib/core/security";
import { saveProfile, workspace, saveOffering, saveResource, autosave, publish, unpublish, suspend, readiness, ownerBusiness } from "@/lib/core/business";
import { deliverNotifications } from "@/lib/core/booking";
import { MockPaymentAdapter } from "@/lib/core/providers";
import { adminOverview, requestRefund, simulateRefund, cleanup } from "@/lib/core/administration";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
    try {
        const op = new URL(request.url).searchParams.get("op") ?? "session", jar = await cookies(), token = jar.get(COOKIE)?.value;
        if (op === "session") {
            if (!applicationEnabled())
                return csrfResponse({ available: false, sandbox: false });
            const app = await runtime();
            if (app.sandbox)
                requireSandbox(request);
            let signedIn = false;
            const browserCsrf=jar.get(CSRF)?.value;
            let currentCsrf=browserCsrf&&/^[A-Za-z0-9_-]{43}$/.test(browserCsrf)?browserCsrf:undefined;
            if (token) {
                    const current = await bootstrapIdentity(app.repo,token,new Date());
                    if(current){
                    signedIn = true;
                    currentCsrf = current.session.csrf;
                    }
            }
            const r = csrfResponse({ available: true, signedIn, sandbox: app.sandbox,bot:{required:!app.sandbox,siteKey:process.env.TURNSTILE_SITE_KEY??null} }, currentCsrf);
            if(app.abuse&&(app.sandbox||(request.headers.get("host")??"")==="jobfray.com"||await tenantQuoteOrigin(request,app.repo)!==undefined)){
                const raw=jar.get(REQUEST_BROWSER)?.value,now=new Date();let valid=false;try{app.abuse.identity.read(raw,now);valid=true;}catch{}
                if(!valid){let legacy:string|undefined;if(raw&&/^[A-Za-z0-9_-]{32,80}$/.test(raw)){const known=await app.repo.transaction([],tx=>tx.find("tokens",{subject:hash(raw),purpose:"REQUEST_CAPABILITY"},{limit:1,ranges:[{field:"expiresAt",operator:"gt",value:now.toISOString()}]}));if(known.length)legacy=raw;}
                r.cookies.set(REQUEST_BROWSER,app.abuse.identity.issue(now,legacy),customerCookieOptions(secure()));}
            }
            return r;
        }
        const app = await runtime();
        if (app.sandbox)
            requireSandbox(request);
        if(op==="preview-site")return response(await previewSite(app.repo,token,string(new URL(request.url).searchParams.get("businessId"),80),new Date()));
        if(op==="automatic-public-area"){const id=string(new URL(request.url).searchParams.get("businessId"),80);return response(await automaticPublicArea(app.repo,token,id,new Date()));}
        const calendarBrowser=(now:Date)=>{try{return app.abuse?.identity.read(jar.get(REQUEST_BROWSER)?.value,now)??"unidentified:"+trustedPrincipal(request);}catch{return "unidentified:"+trustedPrincipal(request);}};
        if(op==="site-calendar"){
            const now=new Date(),p=new URL(request.url).searchParams;
            const businessId=string(p.get("businessId"),80),offeringId=string(p.get("offeringId"),80),fulfillment=string(p.get("fulfillment"),20),preview=p.get("preview")==="1";
            const compute=()=>siteCalendar(app.repo,token,businessId,offeringId,fulfillment,preview,now);
            const calendar=app.sandbox?await compute():await readCalendar(app.repo,trustedPrincipal(request),calendarBrowser(now),preview?hash(token??""):"public",JSON.stringify([businessId,offeringId,fulfillment,preview,p.get("timeZone"),p.get("revision")]),preview,now,compute,async()=>{await app.repo.transaction([],async tx=>{if(preview)await ownerScope(tx,token,businessId,now);else{const b=await tx.get("businesses",businessId);if(b?.status!=="PUBLISHED"||!b.published)throw new AppError("Service unavailable",404);}});});
            return response({...calendar,checkout:app.sandbox||checkoutEnabled()});
        }
        if (op === "slots") {
            if (!app.sandbox)
                await limitSlotRead(app.repo,trustedPrincipal(request),calendarBrowser(new Date()),new Date());
            const p = new URL(request.url).searchParams;
            return response(await app.booking.slots(string(p.get("businessId"), 80), string(p.get("offeringId"), 80), string(p.get("mode"), 20), string(p.get("fulfillment"), 20), string(p.get("date"), 10), new Date(), p.has("partySize") ? whole(Number(p.get("partySize")), 1, 10000) : undefined));
        }
        if (op === "onboarding") return response(await readOnboarding(app.repo, token, new Date()));
        if (op === "slug-availability") {
            const now = new Date(), owner = await app.repo.transaction([], async tx => (await session(tx, token, now)).account);
            await rateLimit(app.repo, "slug-check:" + owner.id, 60, now, 1);
            const slug = normalizeSlug(string(new URL(request.url).searchParams.get("slug"), 40));
            return response(await slugAvailability(app.repo, token, slug, now));
        }
        if(op==="appointment-claims")return response(await new Appointments(app.repo,app.geocoder).claims(token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),new Date(),new URL(request.url).searchParams.get("after")??undefined,new URL(request.url).searchParams.get("history")==="1"));
        if(op==="free-quotes"){if(!app.quotes)throw new AppError("Quotes unavailable",503);const p=new URL(request.url).searchParams;return response(await app.quotes.workerList(token,string(p.get("businessId"),80),new Date(),p.get("after")??undefined,p.get("stage")??""));}
        if(op==="quote"){if(!app.quotes)throw new AppError("Quotes unavailable",503);return response(await app.quotes.view(jar.get(QUOTE_COOKIE)?.value??"",new Date()));}
        if(op==="quote-appointment-context"||op==="quote-calendar"){
            if(!app.quotes)throw new AppError("Quotes unavailable",503);const businessId=string(new URL(request.url).searchParams.get("businessId"),80),now=new Date(),raw=jar.get(QUOTE_COOKIE)?.value??"";
            if(!app.sandbox)await tenantQuoteOrigin(request,app.repo,businessId);
            if(op==="quote-calendar"){const expected={id:string(request.headers.get("x-jobfray-quote-id"),100),version:whole(Number(request.headers.get("x-jobfray-quote-version")),1,1000000000)},compute=()=>app.quotes!.appointmentCalendar(raw,businessId,now,expected);return response(app.sandbox?await compute():await readCalendar(app.repo,trustedPrincipal(request),calendarBrowser(now),hash(raw),JSON.stringify([businessId,expected]),true,now,compute,async()=>{const {context}=await app.quotes!.appointment(raw,businessId,now);if(context.quoteId!==expected.id||context.version!==expected.version)throw new AppError("Quote access does not match this page",403);}));}
            await rateLimit(app.repo,"quote-calendar:"+hash(raw)+":"+(app.sandbox?"local":trustedPrincipal(request)),120,now,1);
            return response({...((await app.quotes.appointment(raw,businessId,now)).context),checkout:app.sandbox||checkoutEnabled()});
        }
        if(op==="quote-selected"){if(!app.quotes)throw new AppError("Quotes unavailable",503);return response(await app.quotes.selectedAppointment(jar.get(QUOTE_COOKIE)?.value??"",jar.get(QUOTE_SELECTION_COOKIE)?.value??"",new Date()));}
        if(op==="quote-slots"){if(!app.sandbox)await limitSlotRead(app.repo,trustedPrincipal(request),calendarBrowser(new Date()),new Date());if(!app.quotes)throw new AppError("Quotes unavailable",503);const p=new URL(request.url).searchParams;await rateLimit(app.repo,"quote-slots:"+hash(jar.get(QUOTE_COOKIE)?.value??"")+":"+(app.sandbox?"local":trustedPrincipal(request)),60,new Date(),1);return response(await app.quotes.slots(jar.get(QUOTE_COOKIE)?.value??"",string(p.get("quoteId"),100),string(p.get("date"),10),new Date()));}
        if(op==="customer-blocks"){if(!app.abuse)throw new AppError("Customer protection is not configured",503);const p=new URL(request.url).searchParams;return response(await app.abuse.list(token,string(p.get("businessId"),80),new Date(),p.get("after")??undefined));}
        if(op==="abuse-reports")return response(await abuseReports(app.repo,token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),new Date(),new URL(request.url).searchParams.get("after")??undefined));
        if(op==="worker-jobs"){const p=new URL(request.url).searchParams;return response(await workerJobs(app.repo,token,string(p.get("businessId"),80),{view:p.get("view")==="history"?"history":"upcoming",text:p.get("text")??"",service:p.get("service")??"",status:p.get("status")??"",from:p.get("from")??"",to:p.get("to")??"",...(p.get("after")?{after:p.get("after")!}:{})},new Date()));}
        if(op==="review-access"){if(!app.sandbox)await rateLimit(app.repo,"review-edge:"+trustedPrincipal(request),60,new Date(),1);return response(await new Reviews(app.repo).access(jar.get(CONFIRMATION)?.value??"",string(new URL(request.url).searchParams.get("requestId"),80),new Date()));}
        if(op==="worker-reviews"||op==="admin-reviews"){const p=new URL(request.url).searchParams;return response(await new Reviews(app.repo).list(token,op==="worker-reviews"?string(p.get("businessId"),80):undefined,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),new Date(),p.get("after")??undefined,p.get("reviewId")??undefined,p.get("reportAfter")??undefined,p.get("filter")??undefined));}
        if(op==="admin-financial"){const p=new URL(request.url).searchParams;return response(await financialReport(app.repo,token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),{from:p.get("from")??"",to:p.get("to")??"",...(p.get("after")?{after:p.get("after")!}:{})},new Date()));}
        if(op==="admin-issues")return response(await operationalIssues(app.repo,token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),new Date(),new URL(request.url).searchParams.get("after")??undefined,new URL(request.url).searchParams.get("notificationAfter")??undefined,new URL(request.url).searchParams.get("abuseAfter")??undefined,new URL(request.url).searchParams.get("history")==="1"));
        if(op==="admin-worker-health"){const now=new Date();await app.repo.transaction([],tx=>requireAdministrator(tx,token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),now));return response(await workerHealthSnapshot(app.repo,now,workerConfiguration().alertSeconds));}
        if(op==="admin-retention-preview")return response(await retentionPlan(app.repo,token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),Number(new URL(request.url).searchParams.get("days")),new Date()));
        if(op==="worker-workspace")return response(await workspace(app.repo,token,new Date(),undefined,false));
        if (op === "workspace")
            return response(await workspace(app.repo, token, new Date(), new URL(request.url).searchParams.get("after") ?? undefined));
        if (op === "confirmation") {
            const receipt=jar.get(CONFIRMATION)?.value;
            if(!receipt&&new URL(request.url).searchParams.get("optional")==="1")return response(null);
            return response(await app.booking.confirmation(receipt ?? ""));
        }
        if (op === "admin")
            return response(await adminOverview(app.repo, token, (process.env.JOBFRAY_ADMIN_EMAILS ?? "").split(","), new Date(), { business: new URL(request.url).searchParams.get("businessAfter") ?? undefined, refund: new URL(request.url).searchParams.get("refundAfter") ?? undefined }));
        if (op === "readiness") {
            const business = await ownerBusiness(app.repo, token, new Date());
            return response({ errors: business ? await app.repo.transaction([], tx => readiness(tx, business)) : ["Create your business first."] });
        }
        if (op === "sandbox-inbox") {
            requireSandbox(request);
            return response({ items: await app.repo.transaction(["sandbox-inbox"], tx => tx.find("outbox", {}, { oneOf: { field: "channel", values: ["EMAIL", "PUSH"] } })) });
        }
        return response({ error: "Not found" }, 404);
    }
    catch (error) {
        return failure(error);
    }
}
export async function POST(request: Request) {
    try {
        const input = await body(request), op = string(input.op, 60), data = input.data ?? {}, v = data as Record<string, unknown>, app = await runtime();
        csrf(request,["quote-submit","request-capability","quote-appointment-select"].includes(op)&&!app.sandbox?await tenantQuoteOrigin(request,app.repo,string(v.businessId,80)):undefined);
        if (app.sandbox)
            requireSandbox(request);
        const now = new Date(), token = cookieValue(request, COOKIE);
        const principal = app.sandbox ? "local-sandbox" : trustedPrincipal(request);
        if (!app.sandbox)
            await rateLimit(app.repo, "edge:" + principal + ":" + locationRateOperation(op), 60, now, 1);
        if (op === "push-subscribe")
            return response(await subscribePush(app.repo, token, string(v.businessId, 80), v.subscription, now));
        if (op === "push-unsubscribe")
            return response(await unsubscribePush(app.repo, token, now));
        // Do not trust forwarded IP. Global + normalized subject limits supplement provider edge limits.
        await rateLimit(app.repo, "http:" + op + ":" + hash(token ?? cookieValue(request, "__Host-jf_csrf") ?? cookieValue(request, "jf_csrf") ?? "anonymous"), 200, now, 1);
        if(op==="admin-retry-operation")return response(await retryOperational(app.repo,token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),string(v.id,100),string(v.kind,30),string(v.evidence,500),now));
        if (op === "register") {
            const result=await register(app.repo,data,now,cookieValue(request,CSRF));
            const r=response({message:result.message,retryAfter:60});
            r.cookies.set(REGISTRATION_COOKIE,result.registrationTicket,{httpOnly:true,secure:secure(),sameSite:"lax",path:"/",maxAge:3600});
            return r;
        }
        if(op==="registration-email")return response(await correctRegistrationEmail(app.repo,cookieValue(request,REGISTRATION_COOKIE),cookieValue(request,CSRF)??"",v.email,now));
        if (op === "login") {
            const result = await login(app.repo, v.email, v.password, now), r = csrfResponse({ signedIn: true }, result.csrf);
            r.cookies.set(COOKIE, result.token, { httpOnly: true, secure: secure(), sameSite: "lax", path: "/", maxAge: 7 * 86400 });
            return r;
        }
        if (op === "recover")
            return response(await recover(app.repo, v.email, now));
        if(op==="resend-verification")return response(await resendVerification(app.repo,v.email,now));
        if(op==="verify-email"||op==="verify-email-auto"||op==="verify-email-signin"){
            const result=await completeEmailVerification(app.repo,v.token,cookieValue(request,CSRF)??"",now,op==="verify-email-signin"?{email:v.email,password:v.password}:undefined);
            if("token" in result&&typeof result.token==="string"&&"csrf" in result&&typeof result.csrf==="string"){const r=csrfResponse({state:result.state,message:result.message,signedIn:true},result.csrf);r.cookies.set(COOKIE,result.token,{httpOnly:true,secure:secure(),sameSite:"lax",path:"/",maxAge:7*86400});return r;}
            return response(result);
        }
        if(op==="reset-password")return response(await consumeAccountToken(app.repo,v.token,"RESET_PASSWORD",v.password,now));
        if (op === "logout") {
            if (token) {
                await unsubscribePush(app.repo, token, now);
            }
            if (token)
                await app.repo.transaction(["session:" + hash(token)], async (tx) => {
                    for (const s of await tx.find("sessions", { tokenHash: hash(token) }))
                        await tx.remove("sessions", s.id);
                });
            const r = response({ signedOut: true });
            r.cookies.set(COOKIE, "", { httpOnly: true, secure: secure(), sameSite: "lax", path: "/", maxAge: 0 });
            return r;
        }
        if (op === "onboarding-upgrade") return response(await upgradeOnboarding(app.repo,token,whole(v.revision,0,2147483647),now));
        if (op === "save-worker-details") { const {businessId,...details}=v; return response(await saveWorkerDetails(app.repo,token,string(businessId,80),details,now)); }
        if (op === "onboarding-save") return response(await saveOnboarding(app.repo, token, data, now));
        if (op === "onboarding-location") return response(await validateOnboardingLocation(app.repo,token,whole(v.revision,0,2147483647),app.geocoder,now,v.confirmed===true,typeof v.publicFingerprint==="string"?v.publicFingerprint:undefined));
        if (op === "onboarding-prepare") return response(await prepareOnboarding(app.repo, token, whole(v.revision, 0, 2147483647), app.geocoder, now));
        if (op === "onboarding-complete") return response(await finishOnboarding(app.repo, token, now));
        if(op==="automatic-public-area"){if(v.confirmed!==true)throw new AppError("Confirm your public area");return response(await automaticPublicArea(app.repo,token,string(v.businessId,80),now,{revision:whole(v.revision,0,2147483647),fingerprint:string(v.fingerprint,64)}));}
        if(op==="adopt-simplified-schedule")return response(await adoptSimplifiedSchedule(app.repo,token,string(v.businessId,80),v.schedule,now));
        if(op==="save-simplified-schedule")return response(await saveSimplifiedSchedule(app.repo,token,string(v.businessId,80),string(v.resourceId,80),v.schedule,now));
        if(op==="delete-unverified-account"){keys(v,["email","password","confirmation"]);return response(await deleteUnverifiedAccount(app.repo,v.email,v.password,v.confirmation,now,cookieValue(request,CSRF)));}
        if(op==="delete-account"){keys(v,["businessId","password","confirmation"]);await deleteAccount(app.repo,token,v.businessId===undefined?undefined:string(v.businessId,80),v.password,v.confirmation,now,()=>new Date());const r=response({deleted:true});r.cookies.set(COOKIE,"",{httpOnly:true,secure:secure(),sameSite:"lax",path:"/",maxAge:0});return r;}
        if(op==="business-category"){keys(v,["businessId","category"]);return response(await saveServiceCategory(app.repo,token,string(v.businessId,80),v.category,now));}
        if (op === "save-profile") {
            await app.repo.transaction([], tx => session(tx, token, now));
            const point = await app.geocoder.address(string(v.address, 250),{city:string(v.city,100),zip:string(v.zip,5)});
            const discoveryPoint = await app.geocoder.zip(string(v.zip, 5));
            return response(await saveProfile(app.repo, token, { ...v, ...point }, now, discoveryPoint));
        }
        if(op==="service-area"){const {businessId,...area}=v;return response(await saveServiceArea(app.repo,token,string(businessId,80),area,app.geocoder,now));}
        if(op === "public-geography"){const {businessId,...geo}=v;return response(await confirmPublicGeography(app.repo,token,string(businessId,80),geo,app.geocoder,now));}
        if(op === "receipt-key-revoke")return response(await revokeReceiptVersion(app.repo,token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),string(v.version,40),string(v.evidence,500),now));
        if(op === "receipt-manage"){if(v.action!=="revoke"&&v.action!=="reissue")throw new AppError("Choose a receipt action");return response(await manageReceipt(app.repo,token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),string(v.requestId,80),v.action,string(v.evidence,500),now));}
        if (op === "save-resource")
            return response(await saveResource(app.repo, token, string(v.businessId, 80), v.id ? string(v.id, 80) : null, v.resource, now));
        if (op === "save-offering")
            return response(await saveOffering(app.repo, token, string(v.businessId, 80), v.id ? string(v.id, 80) : null, v.offering, now));
        if (op === "autosave")
            return response(await autosave(app.repo, token, string(v.businessId, 80), whole(v.revision, 0, 2147483647), v.content, now, v.design !== false));
        if (op === "publish")
            return response(await publish(app.repo, token, string(v.businessId, 80), now));
        if (op === "unpublish")
            return response(await unpublish(app.repo, token, string(v.businessId, 80), now));
        if (op === "suspend")
            return response(await suspend(app.repo, token, string(v.businessId, 80), string(v.reason, 300), (process.env.JOBFRAY_ADMIN_EMAILS ?? "").split(",").filter(Boolean), now));
        if (op === "notification-settings")
            return response(await app.repo.transaction(["tenant:" + string(v.businessId, 80)], async (tx) => {
                await ownerScope(tx, token, string(v.businessId, 80), now);
                const b = (await tx.get("businesses", string(v.businessId, 80)))!;
                if (typeof v.pushEnabled !== "boolean")
                    throw new AppError("Invalid notification preference");
                b.pushEnabled = v.pushEnabled;
                await tx.put("businesses", b);
                return { saved: true };
            }));
        if (op === "request-refund")
            return response(await requestRefund(app.repo, token, (process.env.JOBFRAY_ADMIN_EMAILS ?? "").split(","), string(v.businessId, 80), string(v.requestId, 80), string(v.reason, 50), now));
        if (op === "simulate-refund") {
            requireSandbox(request);
            return response(await simulateRefund(app.repo, token, (process.env.JOBFRAY_ADMIN_EMAILS ?? "").split(","), string(v.refundId, 80), now));
        }
        if (op === "release") {const id=string(v.requestId,80),r=await app.repo.transaction([],tx=>tx.get("requests",id));if(r?.mode==="SERVICE")throw new AppError("Use the worker cancellation control; eligible booking-fee refunds are preserved",409);return response(await app.booking.release(token,string(v.businessId,80),id,now));}
        if(op==="review-submit")return response(await new Reviews(app.repo).submit(cookieValue(request,CONFIRMATION)??"",string(v.requestId,80),v.review,now));
        if(op==="review-report")return response(await new Reviews(app.repo).report(token,string(v.businessId,80),string(v.reviewId,100),string(v.reason,30),now));
        if(op==="review-moderate")return response(await new Reviews(app.repo).moderate(token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),string(v.reviewId,100),v.moderation,now));
        if(op==="appointment-customer"){await rateLimit(app.repo,"appointment-customer:"+hash(cookieValue(request,CONFIRMATION)??"")+":"+principal,20,now,1);if(v.action!=="cancel"&&v.action!=="no-show")throw new AppError("Invalid appointment action");return response(await new Appointments(app.repo,app.geocoder,()=>new Date()).customer(cookieValue(request,CONFIRMATION)??"",string(v.requestId,80),v.action,v.details,now));}
        if(op==="schedule-preview")return response(await siteCalendar(app.repo,token,string(v.businessId,80),string(v.offeringId,80),string(v.fulfillment,20),true,new Date(),{hours:v.hours,storefrontHours:v.storefrontHours,capacity:v.capacity}));
        if(op==="appointment-worker"){if(v.action==="reschedule")throw new AppError("Platform rescheduling is no longer available.",410);if(v.action!=="cancel"&&v.action!=="complete")throw new AppError("Invalid appointment action");return response(await new Appointments(app.repo,app.geocoder,()=>new Date()).worker(token,string(v.businessId,80),string(v.requestId,80),v.action,v.details,now));}
        if(op==="appointment-review")return response(await new Appointments(app.repo,app.geocoder).review(token,(process.env.JOBFRAY_ADMIN_EMAILS??"").split(","),string(v.requestId,80),v.details,now));
        if(op==="quote-open"){if(!app.quotes)throw new AppError("Quotes unavailable",503);const raw=string(v.token,100);await rateLimit(app.repo,"quote-open:"+hash(raw)+":"+principal,10,now,1);await rateLimit(app.repo,"quote-open-ip:"+principal,90,now,1);await app.quotes.view(raw,now);const r=response({opened:true});r.cookies.set(QUOTE_COOKIE,raw,{httpOnly:true,secure:secure(),sameSite:"strict",path:"/",maxAge:14*86400});return r;}
        if(op==="job-archive"){keys(v,["businessId","requestId","version"]);return response(await archiveJob(app.repo,token,string(v.businessId,80),string(v.requestId,100),v.version,now,()=>new Date()));}
        if(op==="quote-organize"){if(!app.quotes)throw new AppError("Quotes unavailable",503);keys(v,["businessId","quoteId","action"]);return response(await app.quotes.organize(token,string(v.businessId,80),string(v.quoteId,100),v.action,now));}
        if(["quote-submit","quote-respond","quote-decline"].includes(op)){if(!app.quotes||!app.abuse||!app.sandbox&&!freeQuotesEnabled())throw new AppError("Free quotes are not open yet",503);if(op==="quote-respond")return response(await app.quotes.respond(token,string(v.businessId,80),string(v.quoteId,100),v.response,now));if(op==="quote-decline")return response(await app.quotes.decline(token,string(v.businessId,80),string(v.quoteId,100),now));const quoteOrigin=app.sandbox?undefined:await tenantQuoteOrigin(request,app.repo,string(v.businessId,80));const result=await app.quotes.submit(app.abuse.identity.read(cookieValue(request,REQUEST_BROWSER),now),principal,data,now,quoteOrigin?new URL(quoteOrigin).hostname:undefined),r=response({submitted:true});r.cookies.set(QUOTE_COOKIE,result.capability,{httpOnly:true,secure:secure(),sameSite:"strict",path:"/",maxAge:14*86400});return r;}
        if(op==="quote-appointment-navigate"||op==="quote-appointment-select"){
            if(!app.quotes)throw new AppError("Quotes unavailable",503);keys(v,op==="quote-appointment-navigate"?["businessId","quoteId","version"]:["businessId","quoteId","version","selection"]);if(op==="quote-appointment-select"&&v.selection===undefined)throw new AppError("Choose an appointment",400);const businessId=string(v.businessId,80),platform=new URL(process.env.JOBFRAY_PUBLIC_ORIGIN??"https://jobfray.com").origin,origin=(app.sandbox?new URL(process.env.JOBFRAY_PUBLIC_ORIGIN??"http://localhost").protocol+"//":"https://")+(request.headers.get("host")??"");
            return response(await app.quotes.transfer(cookieValue(request,QUOTE_COOKIE)??"",businessId,origin,platform,now,op==="quote-appointment-select"?v.selection:undefined,{id:string(v.quoteId,100),version:whole(v.version,1,1000000000)}));
        }
        if(op==="quote-booking"){if(!app.quotes)throw new AppError("Quotes unavailable",503);const result=await app.quotes.receipt(cookieValue(request,QUOTE_COOKIE)??"",string(v.quoteId,100),now),r=response({opened:true});r.cookies.set(CONFIRMATION,result.confirmationToken,{httpOnly:true,secure:secure(),sameSite:"strict",path:"/",maxAge:180*86400});return r;}
        if(op==="quote-convert"){if(!app.quotes||!app.abuse)throw new AppError("Quotes unavailable",503);if(!app.sandbox)requireCheckout();if(!app.sandbox&&(request.headers.get("host")??"")!=="jobfray.com")throw new AppError("Continue on JobFray to book",403);requirePolicyAcceptance(v.policyAcceptance);const result=await app.quotes.convert(cookieValue(request,QUOTE_COOKIE)??"",app.abuse.identity.read(cookieValue(request,REQUEST_BROWSER),now),principal,data,now);if(result.status==="PENDING_PAYMENT")await app.booking.acceptPolicy(result.requestId,result.confirmationToken,v.policyAcceptance,now);const r=response(customerResult(result));r.cookies.set(CONFIRMATION,result.confirmationToken,{httpOnly:true,secure:secure(),sameSite:"strict",path:"/",maxAge:180*86400});return r;}
        if(["customer-block","customer-unblock","customer-report"].includes(op)){if(!app.abuse)throw new AppError("Customer protection is not configured",503);return response(await app.abuse.manage(token,string(v.businessId,80),string(v.requestId,80),op==="customer-block"?"block":op==="customer-unblock"?"unblock":"report",v.reason,now));}
        if (op === "request-capability") {
            if(!app.abuse)throw new AppError("Customer protection is not configured",503);
            if(!app.sandbox)await tenantQuoteOrigin(request,app.repo,string(v.businessId,80));
            const browser=app.abuse.identity.read(cookieValue(request,REQUEST_BROWSER),now);
            return response(await createRequestCapability(app.repo,string(v.businessId,80),browser,now));
        }
        if (op === "review") {
            const selected=parseSelection(v.selection);if(selected.mode!=="SERVICE"&&selected.mode!=="QUOTE")throw new AppError("Retired offerings cannot create new appointments",503);if(selected.mode==="SERVICE"&&!selected.contact.email)throw new AppError("Enter an email address for your protected confirmation");
            if(selected.mode!=="QUOTE"){if(!app.abuse)throw new AppError("Customer protection is not configured",503);if(!app.sandbox&&(request.headers.get("host")??"")!=="jobfray.com")throw new AppError("Continue on JobFray to submit your request",403);await app.abuse.review(app.abuse.identity.read(cookieValue(request,REQUEST_BROWSER),now),selected.businessId,principal,now);}
            return response({ snapshot: await app.booking.preview(v.selection, now) });
        }
        if (op === "checkout") {
            if (app.sandbox)
                requireSandbox(request);
            else
                requireCheckout();
            const appointmentSelection=parseSelection(v.selection);if(appointmentSelection.mode!=="SERVICE"&&appointmentSelection.mode!=="QUOTE")throw new AppError("Retired offerings cannot create new appointments",503);if(appointmentSelection.mode==="SERVICE"&&!appointmentSelection.contact.email)throw new AppError("Enter an email address for your protected confirmation");
            if(!v.review||typeof v.review!=="object"||Array.isArray(v.review))throw new AppError("Review the current price before checkout");
            const selected = v.selection as {
                contact?: {
                    phone?: unknown;
                };
            };
            if (phone(v.confirmedPhone) !== phone(selected?.contact?.phone))
                throw new AppError("Confirm the current phone number");
            if(!app.abuse)throw new AppError("Customer protection is not configured",503);
            if(!app.sandbox&&(request.headers.get("host")??"")!=="jobfray.com")throw new AppError("Continue on JobFray to submit your request",403);
            requirePolicyAcceptance(v.policyAcceptance);
            const browser=app.abuse.identity.read(cookieValue(request,REQUEST_BROWSER),now);
            const previous=await app.repo.transaction([],async tx=>await receiptAccess(tx,cookieValue(request,CONFIRMATION)??"",now).catch(()=>null));let retryOf:string|undefined;
            if(previous&&previous.businessId===appointmentSelection.businessId&&previous.offeringId===appointmentSelection.offeringId&&!previous.quoteId&&!previous.confirmedAt){if(previous.status==="PENDING_PAYMENT"&&Date.parse(previous.expiresAt)>now.getTime()){if(previous.payloadHash!==hash(JSON.stringify(appointmentSelection)))throw new AppError("Continue your existing payment attempt before changing appointment details",409);const existing=await app.booking.resumeQuote(previous.id,null,now);if(existing){await app.booking.acceptPolicy(existing.requestId,existing.confirmationToken,v.policyAcceptance,now);return response(customerResult(existing));}}await app.booking.prepareQuoteRetry(previous.id,null,now);retryOf=previous.id;}
            const result = await app.booking.checkout(v.selection, string(v.capability, 100), retryOf?hash(retryOf+":"+string(v.idempotencyKey,100)):string(v.idempotencyKey,100), now, browser,v.review,{token:v.turnstileToken,principal},undefined,retryOf,cookieValue(request,CONFIRMATION));
            if(result.status==="PENDING_PAYMENT")await app.booking.acceptPolicy(result.requestId,result.confirmationToken,v.policyAcceptance,now);
            const r = response(customerResult(result));
            r.cookies.set(CONFIRMATION, result.confirmationToken, { httpOnly: true, secure: secure(), sameSite: "strict", path: "/", maxAge: 180 * 86400 });
            return r;
        }
        if (op === "payment-start") {
            requireCheckout();
            if (!app.paymentOperations)
                throw new AppError("Payments unavailable", 503);
            const requestId = string(v.requestId, 80), intent = await app.booking.intent(requestId, cookieValue(request, CONFIRMATION) ?? "",now,v.policyAcceptance);
            const row = await app.repo.transaction([], tx => tx.get("requests", requestId));
            if (!row)
                throw new AppError("Not found", 404);
            await app.paymentOperations.track(intent.id, row.businessId, row.expiresAt, now);
            return response({ checkoutUrl: intent.checkoutUrl });
        }
        if (op === "mock-pay") {
            requireSandbox(request);
            if (!(app.payments instanceof MockPaymentAdapter))
                throw new AppError("Mock adapter unavailable", 503);
            const intent = await app.booking.intent(string(v.requestId, 80), cookieValue(request, CONFIRMATION) ?? "",now,v.policyAcceptance), event = app.payments.event(intent);
            return response(await app.booking.paymentEvent(event.payload, event.signature, now));
        }
        if (op === "confirmation-open") {
            const raw = string(v.token, 100);
            await app.booking.openConfirmation(raw, principal, now);
            const r = response({ opened: true });
            r.cookies.set(CONFIRMATION, raw, { httpOnly: true, secure: secure(), sameSite: "strict", path: "/", maxAge: 180 * 86400 });
            return r;
        }
        if (op === "sandbox-reconcile") {
            requireSandbox(request);
            await app.booking.reconcile(now);
            await cleanup(app.repo, now);
            return response({ processed: await deliverNotifications(app.repo, app.notifications, now) });
        }
        throw new AppError("Not found", 404);
    }
    catch (error) {
        return failure(error);
    }
}
