import {bookingAcceptance} from "../lib/policies/booking-consent";
import type { Snapshot } from "../lib/core/model";
import type { ServicePrice } from "../lib/domain/service-catalog";
// Invoked only by the fresh-cluster acceptance controller; not an application entry point.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { PrismaRepository } from "../lib/core/prisma-repository";
import { BookingService } from "../lib/core/booking";
import { saveOffering } from "../lib/core/business";
import { uploadImage } from "../lib/core/media";
import { fixture, input, now } from "./provider-fixtures";
import { historicalFeeRepository, historicalQuoteCheckout } from "./historical-fee-fixtures";
import { LEGACY_FEE_POLICY, BOOKING_FEE_POLICY } from "../lib/domain/fee-policy";

async function main() {
    const settings = JSON.parse(process.env.JF_DISPOSABLE_FIXTURE ?? "null") as { url: string; nonce: string; app: string; port: number; hashes: string } | null;
    assert.ok(settings && /^[a-f0-9-]{36}$/.test(settings.nonce));
    const url = new URL(settings.url); assert.equal(url.hostname, "127.0.0.1"); assert.equal(Number(url.port), settings.port); assert.equal(url.pathname, "/jf_catalog"); assert.equal(url.username, settings.app);
    const client = new PrismaClient({ datasources: { db: { url: settings.url } }, log: [] });
    try {
        const identity = await client.$queryRawUnsafe<Array<{ nonce: string; role: string; privileged: boolean; port: number }>>("SELECT f.nonce,current_user AS role,r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls AS privileged,inet_server_port() AS port FROM isolation.fixture_identity f JOIN pg_roles r ON r.rolname=current_user");
        assert.deepEqual(identity, [{ nonce: settings.nonce, role: settings.app, privileged: false, port: settings.port }]);
        const currentRepo = new PrismaRepository(client);
        const repo:import("../lib/core/repository").Repository=process.argv[2]==="seed"?{transaction:(locks,fn)=>currentRepo.transaction(locks,tx=>fn({...tx,find:async(table,filter,options)=>table==="appointmentSlots"?[]:tx.find(table,filter,options)}))}:currentRepo;
        const financial = async () => {
            const result: Record<string, { count: number; sha256: string }> = {};
            for (const table of ["requests", "allocations", "snapshots", "events", "audits", "refunds"] as const) {
                const rows = await repo.transaction([], tx => tx.find(table, {}));
                result[table] = { count: rows.length, sha256: createHash("sha256").update(JSON.stringify(rows)).digest("hex") };
            }
            return result;
        };
        if (process.argv[2] === "seed") {
            const f = await fixture(20, repo), historical = historicalFeeRepository(repo), service = new BookingService(historical, f.geo, f.payments, "synthetic-confirmation-signing-key-123456789");
            for (const subtotal of [0, 3001, 7501, 15100]) {
                await saveOffering(repo, f.owner.token, f.business.id, f.offering.id, { name: f.offering.name, description: f.offering.description, photos: [], active: true, resourceId: f.resource.id, configurations: f.offering.configurations.map(c => c.mode === "SERVICE" ? { ...c, price: { kind: "FIXED", cents: subtotal } } : c) }, now);
                await service.checkout(input(f), f.capability, "old-" + subtotal, now, "synthetic-browser-capability-binding");
                const r = await service.checkout(input(f), f.capability, "old-" + subtotal, now, "synthetic-browser-capability-binding"), intent = await service.intent(r.requestId, r.confirmationToken, now,bookingAcceptance()), event = f.payments.event(intent);
                await service.paymentEvent(event.payload, event.signature, now);
            }
            const image = await uploadImage(repo, { businessId: f.business.id, kind: "QUOTE", capability: f.capability, browser: "synthetic-browser-capability-binding", contentType: "image/png", bytes: await sharp({ create: { width: 8, height: 8, channels: 3, background: "white" } }).png().toBuffer() }, now);
            const quote = await historicalQuoteCheckout(f, { ...input(f, "QUOTE"), photos: [image.id] }, f.capability, "old-quote", now, "synthetic-browser-capability-binding"), event = f.payments.event(quote.historicalIntent);
            await service.paymentEvent(event.payload, event.signature, now);
            writeFileSync(settings.hashes, JSON.stringify(await financial(), null, 2));
            console.log(JSON.stringify({ seededHistoricalFees: [200, 300, 400, 500], historicalQuote: true, financialRows: await financial() }));
            return;
        }
        assert.equal(process.argv[2], "verify");
        const before = JSON.parse(readFileSync(settings.hashes, "utf8")); assert.deepEqual(await financial(), before);
        const snapshots = await repo.transaction([], tx => tx.find("snapshots", {})), requests = await repo.transaction([], tx => tx.find("requests", {}));
        const original = snapshots.find(s => s.mode === "SERVICE")!, parent = requests.find(r => r.id === original.requestId)!;
        let accepted = 0, rejected = 0;
        async function probe(policy: string, requestMode: string, snapshotMode: string | null, amount: number, subtotal: number | null, valid: boolean) {
            const id = randomUUID(), r = { ...parent, id, mode: requestMode, idempotencyKey: id, reference: id, confirmationHash: id, ...(requestMode === "QUOTE" ? { start: null, end: null } : {}) };
            const s = { ...original, id: randomUUID(), requestId: id, mode: snapshotMode, platformFeeCents: amount, underlyingSubtotalCents: subtotal, pricingPolicyVersion: policy, priceKind: subtotal === null ? "UNKNOWN" : "KNOWN", unitAmountCents: subtotal };
            delete s.servicePrice; // Probe historical snapshots without the additive service-price contract.
            try {
                await client.$transaction(async sql => {
                    await sql.$executeRawUnsafe('INSERT INTO "JfRequest" (id,"businessId","offeringId",mode,status,"idempotencyKey","payloadHash",document) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)', r.id, r.businessId, r.offeringId, r.mode, r.status, r.idempotencyKey, r.payloadHash, JSON.stringify(r));
                    await sql.$executeRawUnsafe('INSERT INTO "JfCheckoutSnapshot" (id,"businessId","requestId","platformFeeCents","underlyingSubtotalCents","pricingPolicyVersion",document) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)', s.id, s.businessId, s.requestId, amount, subtotal, policy, JSON.stringify(s));
                    throw Error("PROBE_ROLLBACK");
                });
            } catch (error) {
                if (valid) { assert.ok(error instanceof Error && error.message === "PROBE_ROLLBACK", String(error)); accepted++; }
                else { const e = error as { meta?: { code?: string }; message?: string }; assert.equal(e.meta?.code, "23514", e.message); assert.match(e.message ?? "", /fee_policy_versioned_check|matching scheduled request/); rejected++; }
            }
        }
        for (const [subtotal, amount] of [[0, 200], [3001, 300], [7501, 400], [15100, 500]] as const) await probe(LEGACY_FEE_POLICY, "SERVICE", "SERVICE", amount, subtotal, true);
        await probe(LEGACY_FEE_POLICY, "QUOTE", "QUOTE", 300, null, true);
        for (const mode of ["SERVICE", "RENTAL", "RESERVATION"]) for (const subtotal of [null, 0, 15100]) await probe(BOOKING_FEE_POLICY, mode, mode, 300, subtotal, true);
        for (const amount of [0, 200, 301, 400, 500]) await probe(BOOKING_FEE_POLICY, "SERVICE", "SERVICE", amount, 0, false);
        await probe(LEGACY_FEE_POLICY, "SERVICE", "SERVICE", 300, 0, false);
        await probe(BOOKING_FEE_POLICY, "QUOTE", "QUOTE", 300, null, false);
        await probe(BOOKING_FEE_POLICY, "QUOTE", "SERVICE", 300, null, false);
        await probe(BOOKING_FEE_POLICY, "SERVICE", null, 300, null, false);
        await probe("unrecognized-policy", "SERVICE", "SERVICE", 300, 0, false);
        let acceptedServices=0,rejectedServices=0;
        const oldOffering=(await repo.transaction([],tx=>tx.find("offerings",{})))[0]!, serviceConfig=oldOffering.configurations.find(c=>c.mode==="SERVICE")!;
        async function catalogProbe(price:unknown,valid:boolean,mode="SERVICE",radius=10) {
            const row={...oldOffering,id:randomUUID(),catalogVersion:2,configurations:[{...serviceConfig,mode,price,radiusMiles:radius}]};
            try { await client.$transaction(async sql=>{
                await sql.$executeRawUnsafe('INSERT INTO "JfOffering"(id,"businessId","resourceId",document)VALUES($1,$2,$3,$4::jsonb)',row.id,row.businessId,row.resourceId,JSON.stringify(row));
                const projection=await sql.$queryRawUnsafe<Array<{document:{offerings:Array<{id:string;configurations:unknown[]}>};modes:string[]}>>('SELECT document,modes FROM "JfDirectoryBusiness" WHERE id=$1',row.businessId);
                assert.deepEqual(projection[0]!.modes,["SERVICE"]);const expectedPublic=row.configurations.map(c=>{const {radiusMiles,...publicFields}=c;void radiusMiles;return {...publicFields,publicCoverageRadiusMiles:null};});assert.deepEqual(projection[0]!.document.offerings.find(o=>o.id===row.id)!.configurations,expectedPublic);
                throw Error("PROBE_ROLLBACK");
            }); } catch(error) {
                if(valid){assert.ok(error instanceof Error&&error.message==="PROBE_ROLLBACK",String(error));acceptedServices++;}
                else {const e=error as {meta?:{code?:string}};assert.equal(e.meta?.code,"23514",String(error));rejectedServices++;}
            }
        }
        for(const p of [{kind:"FIXED",cents:0},{kind:"ESTIMATED",minimumCents:100,maximumCents:200},{kind:"QUOTE_REQUIRED"}])await catalogProbe(p,true);
        for(const p of [{kind:"FIXED",cents:-1},{kind:"FIXED",cents:0.5},{kind:"FIXED",cents:"100"},{kind:"FIXED",cents:100,maximumCents:200},{kind:"ESTIMATED",minimumCents:100,maximumCents:100},{kind:"ESTIMATED",minimumCents:200,maximumCents:100},{kind:"ESTIMATED",minimumCents:0,maximumCents:9007199254740992},{kind:"ESTIMATED",minimumCents:0},{kind:"QUOTE_REQUIRED",cents:0},{kind:"VARIABLE"}])await catalogProbe(p,false);
        for(const mode of ["RENTAL","RESERVATION","QUOTE"])await catalogProbe({kind:"FIXED",cents:100},false,mode);
        await catalogProbe({kind:"FIXED",cents:100},false,"SERVICE",0);
        let acceptedSnapshots=0,rejectedSnapshots=0;
        async function snapshotProbe(price:ServicePrice,tamper:"missing"|"bounds"|"subtotal"|"offering"|null) {
            const offeringId=randomUUID(),id=randomUUID(),config={...serviceConfig,price},item={...oldOffering,id:offeringId,catalogVersion:2,configurations:[config]};
            const r={...parent,id,offeringId,mode:"SERVICE",idempotencyKey:id,reference:id,confirmationHash:id};
            const amount=price.kind==="FIXED"?price.cents:null;
            const s:{-readonly [K in keyof Snapshot]:Snapshot[K]}={...original,id:randomUUID(),requestId:id,offeringId:offeringId as Snapshot["offeringId"],mode:"SERVICE",servicePrice:price,underlyingSubtotalCents:amount,unitAmountCents:amount,priceKind:amount===null?"UNKNOWN":"KNOWN",priceBasis:amount===null?null:"FIXED",platformFeeCents:300,pricingPolicyVersion:BOOKING_FEE_POLICY};
            if(tamper==="missing")delete s.servicePrice;
            if(tamper==="bounds")s.servicePrice={kind:"ESTIMATED",minimumCents:100,maximumCents:999};
            if(tamper==="subtotal"){s.underlyingSubtotalCents=100;s.unitAmountCents=100;}
            if(tamper==="offering")s.offeringId="unrelated-offering" as Snapshot["offeringId"];
            try {await client.$transaction(async sql=>{
                await sql.$executeRawUnsafe('INSERT INTO "JfOffering"(id,"businessId","resourceId",document)VALUES($1,$2,$3,$4::jsonb)',item.id,item.businessId,item.resourceId,JSON.stringify(item));
                await sql.$executeRawUnsafe('INSERT INTO "JfRequest"(id,"businessId","offeringId",mode,status,"idempotencyKey","payloadHash",document)VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)',r.id,r.businessId,r.offeringId,r.mode,r.status,r.idempotencyKey,r.payloadHash,JSON.stringify(r));
                await sql.$executeRawUnsafe('INSERT INTO "JfCheckoutSnapshot"(id,"businessId","requestId","platformFeeCents","underlyingSubtotalCents","pricingPolicyVersion",document)VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',s.id,s.businessId,s.requestId,300,s.underlyingSubtotalCents,s.pricingPolicyVersion,JSON.stringify(s));
                throw Error("PROBE_ROLLBACK");
            });}catch(error){if(tamper===null&&price.kind!=="QUOTE_REQUIRED"){assert.ok(error instanceof Error&&error.message==="PROBE_ROLLBACK",String(error));acceptedSnapshots++;}else{const e=error as {meta?:{code?:string}};assert.equal(e.meta?.code,"23514",String(error));rejectedSnapshots++;}}
        }
        await snapshotProbe({kind:"FIXED",cents:100},null);await snapshotProbe({kind:"ESTIMATED",minimumCents:100,maximumCents:200},null);
        for(const t of ["missing","bounds","subtotal","offering"] as const)await snapshotProbe({kind:"ESTIMATED",minimumCents:100,maximumCents:200},t);
        await snapshotProbe({kind:"QUOTE_REQUIRED"},null);
        const converted={...oldOffering,catalogVersion:2,configurations:[serviceConfig]};
        await assert.rejects(client.$executeRawUnsafe('UPDATE "JfOffering" SET document=$1::jsonb WHERE id=$2',JSON.stringify(converted),oldOffering.id),/Historical retired configurations/);
        const projection=await client.$queryRawUnsafe<Array<{modes:string[]}>>('SELECT modes FROM "JfDirectoryBusiness"');assert.ok(projection.every(p=>p.modes.every(m=>m==="SERVICE")));
        const historicalBusiness=(await repo.transaction([],tx=>tx.find("businesses",{})))[0]!;
        let declarationCases=0,declarationRejections=0;
        for(const licensed of ["YES","NO","NOT_APPLICABLE"])for(const insured of ["YES","NO","NOT_APPLICABLE"]){
            const b={...historicalBusiness,workerOnboardingVersion:2,workerName:"Private synthetic worker",addressPublic:false,declarations:{licensed:{answer:licensed,confirmedAt:now.toISOString()},insured:{answer:insured,confirmedAt:now.toISOString()}}};
            await assert.rejects(client.$transaction(async sql=>{await sql.$executeRawUnsafe('UPDATE "JfBusiness" SET document=$1::jsonb WHERE id=$2',JSON.stringify(b),b.id);throw Error("DECLARATION_ROLLBACK");}),/DECLARATION_ROLLBACK/);declarationCases++;
        }
        const validWorker={...historicalBusiness,workerOnboardingVersion:2,workerName:"Private worker",addressPublic:false,declarations:{licensed:{answer:"YES",confirmedAt:now.toISOString()},insured:{answer:"NO",confirmedAt:now.toISOString()}}};
        for(const bad of [{...validWorker,addressPublic:true},{...validWorker,workerName:""},{...validWorker,declarations:{...validWorker.declarations,insured:{answer:"MAYBE",confirmedAt:now.toISOString()}}},{...validWorker,declarations:{...validWorker.declarations,licensed:{answer:"YES",confirmedAt:"invalid"}}},{...validWorker,declarations:{...validWorker.declarations,licensed:{answer:"YES",confirmedAt:now.toISOString(),verified:true}}}]){
            await assert.rejects(client.$executeRawUnsafe('UPDATE "JfBusiness" SET document=$1::jsonb WHERE id=$2',JSON.stringify(bad),bad.id));declarationRejections++;
        }
        for (const table of ["JfCheckoutSnapshot", "JfPaymentEvent", "JfAudit"]) await assert.rejects(client.$executeRawUnsafe(`UPDATE "${table}" SET document=document`));
        assert.deepEqual(await financial(), before);
        console.log(JSON.stringify({ historicalHashesPreserved: true, acceptedRollbackProbes: accepted, rejectedSqlProbes: rejected, immutableTablesProtected: 3, acceptedServiceProbes:acceptedServices,rejectedServiceProbes:rejectedServices,serviceOnlyProjection:true,acceptedServiceSnapshots:acceptedSnapshots,rejectedServiceSnapshots:rejectedSnapshots,declarationCases,declarationRejections }));
    } finally { await client.$disconnect(); }
}
void main().catch(error => {
    let message = error instanceof Error ? error.message : "Unknown fixture failure";
    try { const settings = JSON.parse(process.env.JF_DISPOSABLE_FIXTURE ?? "null"); if (settings?.url) message = message.replaceAll(decodeURIComponent(new URL(settings.url).password), "[redacted]"); } catch { /* Never display configuration. */ }
    console.error(message.replace(/postgres(?:ql)?:\/\/[^\s]+/g, "[redacted database URL]")); process.exitCode = 1;
});
