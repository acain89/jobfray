import {recordEmailAttempt} from "../core/operational-monitoring";
import {emailDeliveryAllowed} from "../core/email-recipient";
import {displayPhone} from "../domain/presentation";
import { ProviderFailure } from "./provider-failure";
import { randomUUID } from "node:crypto";
import * as webpush from "web-push";
import { networkTransport, type Transport } from "./http";
import type { Repository } from "../core/repository";
import type { NotificationTransport } from "../core/providers";
import type { Outbox } from "../core/model";
import { AppError } from "../core/validation";
import { hash } from "../core/security";
import { pushEndpoint } from "../core/push";
import {receiptAccess} from "../core/receipt-capability";
import {appointmentView} from "../core/appointments";
export class ProductionNotifications implements NotificationTransport {
    constructor(private repo: Repository, private email: NotificationTransport, private config: {
        origin: string;
        vapidPublic?: string;
        vapidPrivate?: string;
        vapidSubject?: string;
    }, private transport: Transport = networkTransport,private clock:()=>number=Date.now) { }
    async send(item: Outbox,budget?:import("../core/providers").DeliveryContext) {
        if(budget?.shouldYield?.())throw new ProviderFailure("WORKER_YIELD",true);
        if (item.channel === "PUSH") {
            await this.push(item,budget);
            return;
        }
        if (item.channel !== "EMAIL")
            throw new AppError("Unsupported notification channel", 400);
        const id = "notification:" + hash(item.key), now = new Date(this.clock());
        if(!await this.repo.transaction([],tx=>emailDeliveryAllowed(tx,item,now)))throw new ProviderFailure("RECIPIENT_IDENTITY_REVIEW",false);
        const state = await this.repo.transaction([id], async (tx) => {
            const previous = await tx.get("operations", id);
            if (previous?.state === "DONE")
                return "DONE";
            if (previous && (Date.parse(String(previous.payload.startedAt)) + 86400000 < this.clock())) {
                await tx.put("operations", { ...previous, state: "FAILED" });
                return "UNCERTAIN";
            }
            let confirmationDetails=typeof previous?.payload.confirmationDetails==="string"?previous.payload.confirmationDetails:undefined;
            if(item.kind==="QUOTE_BOOKING_CONFIRMED"&&!confirmationDetails){
                const request=await receiptAccess(tx,item.body,now);
                if(!request.confirmedAt||request.businessId!==item.businessId||request.contact.email!==item.destination)throw new ProviderFailure("CONFIRMATION_DELIVERY_UNAVAILABLE",false);
                const business=await tx.get("businesses",request.businessId),appointment=await appointmentView(tx,request);
                if(!business)throw new ProviderFailure("CONFIRMATION_DELIVERY_UNAVAILABLE",false);
                const start=appointment?.start??request.start;
                confirmationDetails=["Booking reference: "+request.reference,business.name,request.offeringName,start?new Date(start).toLocaleString("en-US",{timeZone:request.timeZone,weekday:"long",month:"2-digit",day:"2-digit",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}):"",request.fulfillment==="MOBILE"?request.contact.address:request.businessAddress,"Business phone: "+displayPhone(business.phone),"Business email: "+business.email].filter(Boolean).join("\n");
            }
            await tx.put("operations", { id, businessId: item.businessId, kind: "NOTIFICATION", state: "RUNNING", availableAt: now.toISOString(), attempts: (previous?.attempts ?? 0) + 1, leaseUntil: null, payload: { startedAt: previous?.payload.startedAt ?? now.toISOString(), channel: item.channel, key: item.key,...(confirmationDetails?{confirmationDetails}:{}) } });
            return "SEND";
        });
        if (state === "DONE")
            return;
        if (state === "UNCERTAIN")
            throw new ProviderFailure("DELIVERY_UNCERTAIN",false);
        let receipt:void|{providerId:string};
        const context=await this.repo.transaction([],async tx=>{const row=await tx.get("operations",id);return typeof row?.payload.confirmationDetails==="string"?{confirmationDetails:row.payload.confirmationDetails}:undefined;});
        try{if(!await this.repo.transaction([],tx=>emailDeliveryAllowed(tx,item,new Date(this.clock()))))throw new ProviderFailure("RECIPIENT_IDENTITY_REVIEW",false);receipt=await this.email.send(item,context);try{await recordEmailAttempt(this.repo,"accepted",new Date(this.clock()));}catch{/* Monitoring cannot repeat a provider-accepted email. */}}catch(error){
        if(!(error instanceof ProviderFailure&&["RECIPIENT_IDENTITY_REVIEW","WORKER_YIELD","DELIVERY_UNCERTAIN","CONFIRMATION_DELIVERY_UNAVAILABLE"].includes(error.code))){try{await recordEmailAttempt(this.repo,error instanceof ProviderFailure&&["PROVIDER_AUTHORIZATION","PROVIDER_CONFIGURATION"].includes(error.code)?"authorization":error instanceof ProviderFailure&&["INVALID_EMAIL_DESTINATION","PROVIDER_INVALID_REQUEST","PROVIDER_REJECTED"].includes(error.code)?"recipient":"transient",new Date(this.clock()));}catch{/* Existing delivery recovery remains authoritative. */}}
        await this.repo.transaction([id],async tx=>{const row=await tx.get("operations",id);if(row)await tx.put("operations",{...row,state:"FAILED",payload:{...row.payload,failure:error instanceof ProviderFailure?error.code:"DELIVERY_TRANSIENT"}});});throw error;}
        await this.repo.transaction([id], async (tx) => { const row = (await tx.get("operations", id))!; await tx.put("operations", { ...row, state: "DONE",payload:{...row.payload,...(receipt?{providerId:receipt.providerId}:{})} }); });
    }
    private async push(item: Outbox,budget?:import("../core/providers").DeliveryContext) {
        const { vapidPublic, vapidPrivate, vapidSubject } = this.config;
        if (!vapidPublic || !vapidPrivate || !vapidSubject)
            throw new ProviderFailure("PUSH_NOT_CONFIGURED",false);
        if (!item.businessId)
            throw new AppError("Push tenant required");
        const devices = await this.repo.transaction([], tx => tx.find("push", { businessId: item.businessId!, accountId: item.destination, active: true }, { limit: 100 }));
        for (const device of devices) {
            if(budget?.shouldYield?.())throw new ProviderFailure("WORKER_YIELD",true);
            const alive = await this.repo.transaction([], async (tx) => { const sessions = await tx.find("sessions", { accountId: device.accountId, tokenHash: device.sessionHash }); return sessions.some(s => Date.parse(s.expiresAt) > this.clock()); });
            if (!alive) {
                await this.repo.transaction(["push:" + device.id], tx => tx.put("push", { ...device, active: false }));
                continue;
            }
            const key = "push:" + hash(item.key + device.id), leaseToken = randomUUID();
            const claimed = await this.repo.transaction([key], async (tx) => {
                const old = await tx.get("operations", key);
                if (old?.state === "DONE")
                    return false;
                if (old?.leaseUntil && Date.parse(old.leaseUntil) > this.clock())
                    throw new AppError("Push delivery already in progress", 503);
                await tx.put("operations", { id: key, businessId: item.businessId, kind: "PUSH", state: "RUNNING", availableAt: new Date(this.clock()).toISOString(), attempts: (old?.attempts ?? 0) + 1, leaseToken, leaseUntil: new Date(this.clock() + 60000).toISOString(), payload: {} });
                return true;
            });
            if (!claimed)
                continue;
            let details:ReturnType<typeof webpush.generateRequestDetails>;
            try{details=webpush.generateRequestDetails({endpoint:pushEndpoint(device.endpoint),keys:device.keys},JSON.stringify({deliveryKey:hash(item.key),title:"JobFray dashboard update",body:"Open your dashboard for details.",url:"/dashboard"}),{TTL:60,vapidDetails:{subject:vapidSubject,publicKey:vapidPublic,privateKey:vapidPrivate}});}catch{await this.repo.transaction([key],async tx=>{const row=await tx.get("operations",key);if(row?.leaseToken===leaseToken)await tx.put("operations",{...row,state:"FAILED",leaseUntil:null,payload:{failure:"PUSH_CONFIGURATION_OR_SUBSCRIPTION_INVALID"}});});throw new ProviderFailure("PUSH_CONFIGURATION_OR_SUBSCRIPTION_INVALID",false);}
            const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 8000);
            try {
                const response = await this.transport(device.endpoint, { method: details.method, headers: details.headers as Record<string, string>, body: details.body ? new Uint8Array(details.body) : null, signal: controller.signal, redirect: "error" });
                if ([404, 410].includes(response.status)) {
                    await this.repo.transaction(["push:" + device.id], tx => tx.put("push", { ...device, active: false }));
                    await this.repo.transaction([key],async tx=>{const row=await tx.get("operations",key);if(row?.leaseToken===leaseToken)await tx.put("operations",{...row,state:"DONE",leaseUntil:null,payload:{invalidDestination:true}});});
                    continue;
                }
                if (!response.ok)
                    throw new ProviderFailure("PUSH_REJECTED",response.status===429||response.status>=500);
                await this.repo.transaction([key], async (tx) => {
                    const current = await tx.get("operations", key);
                    if (current?.leaseToken === leaseToken)
                        await tx.put("operations", { ...current, state: "DONE", leaseUntil: null });
                });
            }
            catch(error){await this.repo.transaction([key],async tx=>{const row=await tx.get("operations",key);if(row?.leaseToken===leaseToken&&row.state==="RUNNING")await tx.put("operations",{...row,state:error instanceof ProviderFailure&&!error.retryable?"FAILED":"PENDING",leaseUntil:null,payload:{failure:error instanceof ProviderFailure?error.code:"PUSH_TRANSIENT"}});});throw error;}
            finally {
                clearTimeout(timer);
            }
        }
    }
}
