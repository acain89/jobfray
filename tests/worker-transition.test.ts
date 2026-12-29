import {emailRetirementKey} from "../lib/core/account-email";
import test from "node:test";
import assert from "node:assert/strict";
import { nonfinancialWorker } from "../lib/core/worker-transition";
import { MemoryRepository } from "../lib/core/repository";
import { validateConfiguration } from "../lib/core/configuration";
import { createRequire } from "node:module";
import { POST } from "../app/api/worker/route";
const { createWorker } = createRequire(import.meta.url)("../workers/jobfray-ingress.mjs");
const accepted = { JOBFRAY_WORKER_MODE: "nonfinancial", JOBFRAY_PRODUCTION_PROVIDERS: "1", JOBFRAY_PROVIDER_OPERATIONS_ENABLED: "1", JOBFRAY_RELEASE_PROVIDERS_VERIFIED: "1", JOBFRAY_CHECKOUT_ENABLED: "0" };
const key = "synthetic-transition-key-".repeat(3);

test("notification-only worker requires every independent opt-in before touching persistence or providers", async () => {
    const repo = new MemoryRepository(); let sent = 0;
    for (const field of ["JOBFRAY_WORKER_MODE", "JOBFRAY_PRODUCTION_PROVIDERS", "JOBFRAY_PROVIDER_OPERATIONS_ENABLED", "JOBFRAY_RELEASE_PROVIDERS_VERIFIED"])
        await assert.rejects(nonfinancialWorker(repo, { send: async () => { sent++; } }, { ...accepted, [field]: "0" }), /not authorized/);
    assert.equal(sent, 0);
    assert.throws(() => validateConfiguration({ JOBFRAY_WORKER_MODE: "typo" }), /worker mode/);
});

test("notification-only worker can deliver a synthetic outbox item with Checkout off and no payment or cleanup operations", async () => {
    const repo = new MemoryRepository(), now = new Date("2026-11-24T00:00:00Z");
    await repo.transaction([], tx => tx.put("outbox", { id: "synthetic", businessId: null, key: "synthetic-only", destination: "owner@example.test", channel: "EMAIL", kind: "TEST", body: "synthetic", state: "PENDING", attempts: 0, availableAt: now.toISOString(), leaseUntil: null }));
    const original = repo.transaction.bind(repo);let recipientChecks=0;
    repo.transaction = (locks, fn) => original(locks, tx => fn(new Proxy(tx, { get(target, property) {
        const value = Reflect.get(target, property);
        if (typeof value !== "function") return value;
        return (...args: unknown[]) => { if(args[0]==="operations"){assert.equal(property,"get");assert.equal(args[1],emailRetirementKey("owner@example.test"));recipientChecks++;}else assert.equal(args[0], "outbox", "notification-only worker must not touch payment, refund or cleanup tables"); return Reflect.apply(value, target, args); };
    } })));
    let sent = 0;
    const result = await nonfinancialWorker(repo, { send: async () => { sent++; } }, accepted, now);
    assert.equal(sent, 1);assert.equal(recipientChecks,1); assert.equal(result.mode, "nonfinancial"); assert.equal(result.financialOperationsExecuted, false); assert.equal(result.mutationsExecuted, true);
    assert.equal((await repo.transaction([], tx => tx.get("outbox", "synthetic")))?.state, "SENT");
});

test("staged scheduler notification-only mode survives re-entry while other modes and bad credentials stay in maintenance", async () => {
    const env = { ACCEPTANCE_ENABLED: "0", SCHEDULER_ENABLED: "1", SCHEDULER_MODE: "nonfinancial", JOBFRAY_WORKER_KEY: key, JOBFRAY_EDGE_SECRET: key, ROUTING_MODE: "maintenance" };
    let calls = 0;
    const worker = createWorker(async (request: Request): Promise<Response> => {
        calls++;
        assert.equal(request.headers.get("x-jobfray-worker-mode"), "nonfinancial");
        if (calls === 1) { const inbound = new Request(request); inbound.headers.set("cf-connecting-ip", "203.0.113.8"); Object.defineProperty(inbound, "cf", { value: { colo: "TEST" } }); return worker.fetch(inbound, env); }
        return Response.json({ mode: "nonfinancial", financialOperationsExecuted: false, mutationsExecuted: true });
    });
    await worker.scheduled({}, env); assert.equal(calls, 2);
    const rejected: Array<[string, string]> = [["full", key], ["read_only", key], ["nonfinancial", "forged"]];
    for (const [mode, auth] of rejected) {
        const request = new Request("https://jobfray.com/api/worker", { method: "POST", headers: { Authorization: "Bearer " + auth, "x-jobfray-worker-mode": mode } });
        assert.equal((await worker.fetch(request, env)).status, 503);
    }
});

test("authenticated worker route selects notification-only execution with Checkout disabled and never reaches financial services", async () => {
    const settings = { ...accepted, JOBFRAY_WORKER_KEY: key };
    const before = Object.fromEntries(Object.keys(settings).map(name => [name, process.env[name]]));
    const previousRuntime = Object.getOwnPropertyDescriptor(globalThis, "jobfrayRuntime");
    Object.assign(process.env, settings);
    Object.defineProperty(globalThis, "jobfrayRuntime", { configurable: true, writable: true, value: Promise.resolve({
        repo: new MemoryRepository(), notifications: { send: async () => { throw new Error("No queued notification expected"); } }, sandbox: false,
        get paymentOperations() { throw new Error("Financial service accessed"); },
        get booking() { throw new Error("Booking reconciliation accessed"); },
        get storage() { throw new Error("Media cleanup accessed"); },
    }) });
    try {
        const response = await POST(new Request("https://jobfray.com/api/worker", { method: "POST", headers: { Authorization: "Bearer " + key, "x-jobfray-worker-mode": "nonfinancial" } }));
        const value = await response.json();
        assert.equal(response.status, 200); assert.equal(value.mode, "nonfinancial"); assert.equal(value.financialOperationsExecuted, false);
        assert.equal(value.notificationAttempts, 0); assert.equal(value.mutationsExecuted, false);
    } finally {
        for (const [name, value] of Object.entries(before)) { if (value === undefined) delete process.env[name]; else process.env[name] = value; }
        if (previousRuntime) Object.defineProperty(globalThis, "jobfrayRuntime", previousRuntime); else Reflect.deleteProperty(globalThis, "jobfrayRuntime");
    }
});


test("quarantined recipient decisions do not starve fresh mail and are observable",async()=>{const repo=new MemoryRepository(),now=new Date("2026-12-29T12:00:00Z");await repo.transaction([],async tx=>{for(let n=0;n<61;n++)await tx.put("outbox",{id:n===60?"z-fresh":"stale-"+String(n).padStart(3,"0"),businessId:null,key:"quarantine-fixture:"+n,destination:"owner@example.test",channel:"EMAIL",kind:n===60?"TEST":"SECURITY",body:"Synthetic fixture only",state:"PENDING",attempts:0,availableAt:now.toISOString(),leaseUntil:null});});const sent:string[]=[];const result=await nonfinancialWorker(repo,{send:async row=>{sent.push(row.id);}},accepted,now);assert.deepEqual(sent,["z-fresh"]);assert.equal(result.notificationAttempts,1);assert.equal(result.notificationQuarantined,60);assert.equal(result.mutationsExecuted,true);assert.equal(await repo.transaction([],tx=>tx.count("outbox",{state:"FAILED"})),60);});

test("quarantine-only work obeys the worker quota and reports actual mutations",async()=>{const repo=new MemoryRepository(),now=new Date("2026-12-29T12:00:00Z");await repo.transaction([],async tx=>{for(let n=0;n<25;n++)await tx.put("outbox",{id:"stale-"+n,businessId:null,key:"bounded-quarantine:"+n,destination:"owner@example.test",channel:"EMAIL",kind:"SECURITY",body:"Synthetic fixture only",state:"PENDING",attempts:0,availableAt:now.toISOString(),leaseUntil:null});});const transport={send:async()=>{throw Error("Stale mail must not be dispatched");}},config={...accepted,JOBFRAY_WORKER_NOTIFICATION_LIMIT:"20"};const first=await nonfinancialWorker(repo,transport,config,now);assert.equal(first.notificationAttempts,0);assert.equal(first.notificationQuarantined,20);assert.equal(first.mutationsExecuted,true);assert.equal(await repo.transaction([],tx=>tx.count("outbox",{state:"PENDING"})),5);const second=await nonfinancialWorker(repo,transport,config,now);assert.equal(second.notificationQuarantined,5);assert.equal(second.notificationAttempts,0);assert.equal(second.mutationsExecuted,true);});
