import {immutableFinancialOperation} from "../domain/financial-facts";
import { reviewMutation } from "../domain/reviews";
import { mkdir, readFile, writeFile, rename, rm, open, stat } from "node:fs/promises";
import { resolve, join, relative, isAbsolute } from "node:path";
import { randomUUID } from "node:crypto";
import type { Table, Tables } from "./model";
import { storedDocument } from "./documents";
import { AppError } from "./validation";
export interface QueryOptions {
    limit?: number;
    containsPhoto?: string;
    orderBy?: "createdAt" | "availableAt";
    afterValue?: string;
    oneOf?: {
        field: string;
        values: readonly string[];
    };
    afterId?: string | undefined;
    ranges?: {
        field: string;
        operator: "lt" | "lte" | "gt" | "gte" | "ne" | "notNull";
        value?: string;
    }[];
}
export function queryLimit(options?: QueryOptions) {
    const limit = options?.limit ?? 10000;
    if (!Number.isInteger(limit) || limit < 1 || limit > 10000)
        throw new AppError("Invalid query limit");
    return limit;
}
export interface Transaction {
    adminAccountCounts?(adminIds:string[]):Promise<{verified:number;unverified:number;deleted:number;historical:number}>;
    adminReviewRows?(filter:string,after?:string):Promise<import("./model").Operation[]>;
    adminAggregate?(input:import("./admin-reporting").ReportingInput):Promise<import("./admin-reporting").AdminAggregate>;
    adminRecords?(input:import("./admin-records").AdminRecordQuery,now:Date):Promise<import("./admin-records").AdminRecordPage>;
    enqueueHistory?(paymentIds:readonly string[],now:Date):Promise<number>;
    count<K extends Table>(table: K, filter: Partial<Tables[K]>): Promise<number>;
    get<K extends Table>(table: K, id: string): Promise<Tables[K] | null>;
    find<K extends Table>(table: K, filter: Partial<Tables[K]>, options?: QueryOptions): Promise<Tables[K][]>;
    put<K extends Table>(table: K, row: Tables[K]): Promise<void>;
    remove<K extends Table>(table: K, id: string): Promise<void>;
}
export interface Repository {
    workerQuoteRows?(businessId:string,stage:string,now:Date,after?:string):Promise<import("./model").Operation[]>;
    publicReviewItems?(businessId:string):Promise<{rating:number;text:string;createdAt:string}[]>;
    searchWorkerJobs?(businessId:string,q:import("./worker-dashboard").JobQuery,now:Date):Promise<import("./worker-dashboard").JobPage>;
    reviewSummaries?(ids:string[]):Promise<Record<string,import("../domain/reviews").ReviewSummary>>;
    searchDirectory?(query: import("./discovery").DirectoryQuery): Promise<import("./discovery").DirectoryRow[]>;
    transaction<T>(locks: readonly string[], fn: (tx: Transaction) => Promise<T>): Promise<T>;
}
type State = {
    [K in Table]: Record<string, Tables[K]>;
};
export const TABLES: Table[] = ["appointmentSlots", "operations", "push", "accounts", "sessions", "tokens", "businesses", "offerings", "resources", "requests", "allocations", "snapshots", "events", "outbox", "media", "audits", "refunds", "rates"];
function empty(): State { return Object.fromEntries(TABLES.map(t => [t, {}])) as State; }
function transactionFor(state: State,onWrite:()=>void=()=>{}): Transaction {
    return {
        async count(table, filter) { return Object.values(state[table]).filter(row => Object.entries(filter).every(([key, value]) => (row as unknown as Record<string, unknown>)[key] === value)).length; },
        async get(table, id) { return state[table][id] ? storedDocument(table, structuredClone(state[table][id])) : null; },
        async find(table, filter, options) {
            const limit = queryLimit(options);
            const rows = Object.values(state[table]).filter(row => {
                const r = row as unknown as Record<string, unknown>;
                const photos=table==="operations"&&(r.payload&&typeof r.payload==="object")?(r.payload as Record<string,unknown>).photos:r.photos;
                const after=!options?.afterId||!options.orderBy&&row.id>options.afterId||!!options.orderBy&&(options.orderBy==="availableAt"?(String(r.availableAt)>options.afterValue!||String(r.availableAt)===options.afterValue&&row.id>options.afterId!):(String(r.createdAt)<options.afterValue!||String(r.createdAt)===options.afterValue&&row.id<options.afterId!));
                return (!options?.containsPhoto || Array.isArray(photos) && photos.includes(options.containsPhoto)) && (!options?.oneOf || options.oneOf.values.includes(String(r[options.oneOf.field]))) && after && Object.entries(filter).every(([k, v]) => r[k] === v)
                    && (options?.ranges ?? []).every(({ field, operator, value }) => {
                        const actual = r[field];
                        if (operator === "notNull")
                            return actual !== null && actual !== undefined;
                        if (typeof actual !== "string" || value === undefined)
                            return false;
                        return operator === "ne" ? actual !== value : operator === "lt" ? actual < value : operator === "lte" ? actual <= value : operator === "gt" ? actual > value : actual >= value;
                    });
            }).sort((a, b) => {
                if (options?.orderBy) {
                    const x = (a as unknown as Record<string, string>)[options.orderBy]!, y = (b as unknown as Record<string, string>)[options.orderBy]!;
                    if (x !== y)
                        return options.orderBy==="availableAt"?(x<y?-1:1):(x>y?-1:1);
                    return options.orderBy==="availableAt"?a.id.localeCompare(b.id):a.id > b.id ? -1 : a.id < b.id ? 1 : 0;
                }
                return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
            });
            if (!options?.limit && rows.length > limit)
                throw new AppError("Collection requires pagination", 503);
            return rows.slice(0, limit).map(row => storedDocument(table, structuredClone(row)));
        },
        async put(table, row) {
            if(table==="operations"&&state.operations[row.id]){reviewMutation(state.operations[row.id],row);immutableFinancialOperation(state.operations[row.id],row);}
            if ((table === "snapshots" || table === "events" || table === "audits") && state[table][row.id])
                throw new AppError("Immutable record", 409);
            (state[table] as Record<string, Tables[typeof table]>)[row.id] = structuredClone(row);onWrite();
        },
        async remove(table, id) {
            if(table==="operations"&&["RECEIPT_KEY_REVOCATION","RECEIPT_STATE"].includes(state.operations[id]?.kind??""))throw new AppError("Receipt revocation evidence cannot be deleted",409);
            if(table==="operations"&&["VERIFIED_REVIEW","REVIEW_REPORT","FINANCIAL_FACT","PAYMENT_ATTEMPT"].includes(state.operations[id]?.kind??""))throw new AppError("Review evidence cannot be deleted",409);
            if (["snapshots", "events", "audits", "requests", "refunds"].includes(table))
                throw new AppError("Historical record cannot be deleted", 409);
            delete state[table][id];onWrite();
        },
    };
}
/** Test-only transactional repository. Serializes concurrent callbacks and rolls back thrown operations. */
export class MemoryRepository implements Repository {
    private state = empty();
    private queue = Promise.resolve();
    async transaction<T>(_locks: readonly string[], fn: (tx: Transaction) => Promise<T>): Promise<T> {
        let release!: () => void;
        const previous = this.queue;
        this.queue = new Promise<void>(r => release = r);
        await previous;
        try {
            const state = structuredClone(this.state), result = await fn(transactionFor(state));
            this.state = state;
            return result;
        }
        finally {
            release();
        }
    }
}
/** Explicit local sandbox only. Atomic replacement and inter-process lock; never a production DB substitute. */
export class FileRepository implements Repository {
    constructor(private directory: string) {
        const location = relative(resolve(process.cwd(), "artifacts"), resolve(directory));
        if (location.startsWith("..") || isAbsolute(location))
            throw new Error("Sandbox data must remain in this worktree's artifacts directory");
    }
    async transaction<T>(_locks: readonly string[], fn: (tx: Transaction) => Promise<T>): Promise<T> {
        await mkdir(this.directory, { recursive: true });
        const lock = join(this.directory, "transaction.lock"), file = join(this.directory, "state.json");
        let acquired = false;
        for (let i = 0; i < 200; i++) {
            try {
                await mkdir(lock);
                acquired = true;
                break;
            }
            catch (error) {
                const code=(error as NodeJS.ErrnoException).code;
                if(["EPERM","EACCES","EBUSY"].includes(code??"")){await new Promise(r=>setTimeout(r,25));continue;}
                if(code!=="EEXIST")throw error;
                try {
                    const pid = Number(await readFile(join(lock, "owner"), "utf8"));
                    if (Number.isInteger(pid) && pid > 0) {
                        try {
                            process.kill(pid, 0);
                        }
                        catch (e) {
                            if ((e as NodeJS.ErrnoException).code === "ESRCH")
                                await rm(lock, { recursive: true,maxRetries:5,retryDelay:25 });
                        }
                    }
                }
                catch {
                    if (Date.now() - (await stat(lock).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs > 300000)
                        throw new AppError("Sandbox lock requires recovery", 503);
                }
                await new Promise(r => setTimeout(r, 25));
            }
        }
        if (!acquired)
            throw new AppError("Storage busy; retry shortly", 503);
        try {
            await writeFile(join(lock,"owner"),String(process.pid));
            let state: State;
            try {
                state = { ...empty(), ...JSON.parse(await readFile(file, "utf8")) } as State;
            }
            catch (e) {
                if ((e as NodeJS.ErrnoException).code !== "ENOENT")
                    throw e;
                state = empty();
            }
            let dirty=false;const result = await fn(transactionFor(state,()=>{dirty=true;}));if(!dirty)return result;const temp = join(this.directory, randomUUID() + ".tmp");
            const handle = await open(temp, "wx", 0o600);
            try {
                await handle.writeFile(JSON.stringify(state));
                await handle.sync();
            }
            finally {
                await handle.close();
            }
            for(let attempt=0;attempt<8;attempt++){
                try{await rename(temp,file);break;}
                catch(error){if(!["EPERM","EACCES","EBUSY"].includes((error as NodeJS.ErrnoException).code??"")||attempt===7){await rm(temp,{force:true}).catch(()=>{});throw error;}await new Promise(r=>setTimeout(r,25*(attempt+1)));}
            }
            return result;
        }
        finally {
            await rm(lock, { recursive: true,maxRetries:5,retryDelay:25 });
        }
    }
}
export const SQL_TABLES: Record<Table, string> = { appointmentSlots:"JfAppointmentSlot", operations: "JfOperation", push: "JfPushDevice", accounts: "JfAccount", sessions: "JfSession", tokens: "JfToken", businesses: "JfBusiness", offerings: "JfOffering", resources: "JfResource", requests: "JfRequest", allocations: "JfAllocation", snapshots: "JfCheckoutSnapshot", events: "JfPaymentEvent", outbox: "JfOutbox", media: "JfMedia", audits: "JfAudit", refunds: "JfRefund", rates: "JfRateBucket" };
/** Columns are fixed code-owned identifiers. All values, including JSON lookup keys, are bound parameters. */
export function indexedColumns<K extends Table>(table: K, row: Tables[K]): Record<string, unknown> {
    const r = row as unknown as Record<string, unknown>, out: Record<string, unknown> = {};
    const names: Partial<Record<Table, string[]>> = { appointmentSlots:["businessId","requestId","resourceId","units","start","end","status","expiresAt"], operations: ["businessId", "kind", "state", "availableAt"], push: ["businessId", "accountId", "sessionHash", "endpointHash", "active"], accounts: ["email"], sessions: ["accountId", "tokenHash", "expiresAt"], tokens: ["hash", "purpose", "expiresAt"], businesses: ["ownerId", "slug", "status"], offerings: ["businessId", "resourceId"], resources: ["businessId", "capacity"], requests: ["businessId", "offeringId", "mode", "status", "idempotencyKey", "payloadHash"], allocations: ["businessId", "requestId", "resourceId", "units", "start", "end", "status", "expiresAt"], snapshots: ["businessId", "requestId", "platformFeeCents", "underlyingSubtotalCents", "pricingPolicyVersion"], events: ["businessId", "requestId", "providerId"], outbox: ["businessId", "key", "state", "availableAt"], media: ["businessId", "expiresAt"], audits: ["businessId", "requestId"], refunds: ["businessId", "requestId", "paymentId", "state"], rates: ["expiresAt"] };
    for (const key of names[table] ?? []) {
        let value = r[key] ?? null;
        if (["start", "end", "expiresAt", "availableAt"].includes(key) && typeof value === "string")
            value = new Date(value);
        if (key === "underlyingSubtotalCents" && typeof value === "number")
            value = BigInt(value);
        out[key] = value;
    }
    return out;
}
