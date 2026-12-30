import { verifiedReview } from "../domain/reviews";
import {aggregateAdministrator,boundedAdministratorRead} from "./admin-aggregate-sql";
import {administratorRecordsSql} from "./admin-records";
import { indexedReviewSummaries } from "./review-summary";
import { indexedWorkerJobs } from "./worker-dashboard";
import { Prisma, PrismaClient } from "@prisma/client";
import {historyJob} from "./historical-financial";
import type { Table, Tables } from "./model";
import type { Repository, Transaction } from "./repository";
import { SQL_TABLES, indexedColumns, queryLimit } from "./repository";
import { storedDocument } from "./documents";
import { AppError } from "./validation";
import {DatabaseAdmission} from "./database-admission";
const admission=new WeakMap<PrismaClient,DatabaseAdmission>();
/** Construction is side-effect free. Runtime is disabled unless separately configured after DB verification. */
import { indexedDirectory, type DirectoryQuery } from "./discovery";
export class PrismaRepository implements Repository {
    async workerQuoteRows(businessId:string,stage:string,now:Date,after?:string){
      const effective=Prisma.sql`CASE WHEN q.document->'payload'->>'state' IN ('SUBMITTED','RESPONDED') AND q."availableAt"<=${now.toISOString()}::timestamptz THEN 'EXPIRED' ELSE q.document->'payload'->>'state' END`;
      const completed=Prisma.sql`m.document->'payload'->>'completedAt' IS NOT NULL`,archived=Prisma.sql`m.document->'payload'->>'archivedAt' IS NOT NULL`,reported=Prisma.sql`m.document->'payload'->>'reportedAt' IS NOT NULL`;
      const unmanaged=Prisma.sql`NOT (${completed} OR ${archived} OR ${reported})`;
      const condition=stage==="COMPLETED"?Prisma.sql`${completed} AND NOT (${archived})`:stage==="DELETED"?archived:stage==="REPORTED"?reported:stage==="ACTIVE"?Prisma.sql`${unmanaged} AND ${effective} IN ('SUBMITTED','RESPONDED')`:stage==="CLOSED"?Prisma.sql`${effective} IN ('DECLINED','EXPIRED')`:stage==="SUBMITTED"||stage==="RESPONDED"?Prisma.sql`${unmanaged} AND ${effective}=${stage}`:stage?Prisma.sql`${effective}=${stage}`:Prisma.sql`TRUE`;
      const rows=await this.client.$queryRaw<{document:unknown}[]>(Prisma.sql`SELECT q.document FROM "JfOperation" q LEFT JOIN "JfOperation" m ON m.id='quote-workflow:'||q.id AND m."businessId"=q."businessId" AND m.kind='QUOTE_WORKFLOW' WHERE q."businessId"=${businessId} AND q.kind='FREE_QUOTE' AND (${condition}) ${after?Prisma.sql`AND q.id>${after}`:Prisma.empty} ORDER BY q.id LIMIT 21`);return rows.map(r=>storedDocument("operations",r.document));
    }
    searchWorkerJobs(businessId:string,q:import("./worker-dashboard").JobQuery,now:Date){return indexedWorkerJobs(this.client,businessId,q,now);}
    async publicReviewItems(businessId:string){const rows=await this.client.$queryRaw<{payload:unknown}[]>(Prisma.sql`SELECT document->'payload' AS payload FROM "JfOperation" WHERE "businessId"=${businessId} AND kind='VERIFIED_REVIEW' AND document->'payload'->>'visibility'='PUBLISHED' ORDER BY "availableAt" DESC,id DESC LIMIT 3`);return rows.map(row=>{const r=verifiedReview(row.payload);return {rating:r.rating,text:r.text,createdAt:r.createdAt};});}
    reviewSummaries(ids:string[]){return indexedReviewSummaries(this.client,ids);}
    searchDirectory(query: DirectoryQuery) { return indexedDirectory(this.client, query); }
    constructor(private client: PrismaClient, private onRetry: () => void = () => { }) { }
    async transaction<T>(locks: readonly string[], fn: (tx: Transaction) => Promise<T>): Promise<T> {
        let gate=admission.get(this.client);if(!gate){gate=new DatabaseAdmission();admission.set(this.client,gate);}
        const started=performance.now();
        for (let attempt = 0; attempt < 8; attempt++) {
            try {
                const release=await gate.acquire();
                try{return await this.client.$transaction(async (sql) => {
                    await sql.$queryRaw`SELECT set_config('lock_timeout','2000',true), set_config('statement_timeout','10000',true)`;
                    for (const key of [...new Set(locks)].sort())
                        await sql.$queryRaw `SELECT pg_advisory_xact_lock(hashtextextended(${key},0))::text`;
                    const tx: Transaction = {
                        async adminAccountCounts(ids){const rows=await sql.$queryRaw<{value:{verified:number;unverified:number;deleted:number;historical:number}}[]>(Prisma.sql`SELECT jsonb_build_object('verified',count(*) FILTER(WHERE a.document->>'deletedAt' IS NULL AND a.document->>'verifiedAt' IS NOT NULL),'unverified',count(*) FILTER(WHERE a.document->>'deletedAt' IS NULL AND a.document->>'verifiedAt' IS NULL),'deleted',count(*) FILTER(WHERE a.document->>'deletedAt' IS NOT NULL),'historical',count(*)) value FROM "JfAccount" a WHERE NOT (a.id=ANY(${ids}::text[]) AND NOT EXISTS(SELECT 1 FROM "JfBusiness" b WHERE b."ownerId"=a.id))`);return rows[0]!.value;},
                        async adminReviewRows(filter,after){const condition=filter==="reported"?Prisma.sql`EXISTS(SELECT 1 FROM "JfOperation" report WHERE report.kind='REVIEW_REPORT' AND report.document->'payload'->>'reviewId'=r.id AND report.document->'payload'->>'createdAt'>coalesce(r.document->'payload'->'moderation'->-1->>'at',''))`:filter==="all"?Prisma.sql`TRUE`:Prisma.sql`r.document->'payload'->>'visibility'=${filter.toUpperCase()}`;const rows=await sql.$queryRaw<{document:unknown}[]>(Prisma.sql`SELECT r.document FROM "JfOperation" r WHERE r.kind='VERIFIED_REVIEW' AND ${condition} ${after?Prisma.sql`AND r.id>${after}`:Prisma.empty} ORDER BY r.id LIMIT 20`);return rows.map(r=>storedDocument("operations",r.document));},
                        adminAggregate:input=>aggregateAdministrator(sql,input),
                        adminRecords:(input,now)=>boundedAdministratorRead(sql,()=>administratorRecordsSql(sql,input,now)),
                        async enqueueHistory(ids,now){if(ids.length>500)throw new AppError("Invalid history page");const rows=[...new Set(ids)].map(id=>historyJob(id,now));if(!rows.length)return 0;return sql.$executeRaw`INSERT INTO "JfOperation" ("id","businessId","kind","state","availableAt","document") SELECT d->>'id',NULL,'FINANCIAL_HISTORY','PENDING',${now},d FROM jsonb_array_elements(${JSON.stringify(rows)}::jsonb) d ON CONFLICT ("id") DO UPDATE SET "state"='PENDING',"availableAt"=EXCLUDED."availableAt","document"=EXCLUDED."document" WHERE "JfOperation"."kind"='FINANCIAL_HISTORY' AND "JfOperation"."state"='DONE' AND "JfOperation"."availableAt"<=${new Date(now.getTime()-86400000)}`;},
                        async count(table, filter) {
                            const columns = new Set(["id", ...Object.keys(indexedColumns(table, {} as Tables[typeof table]))]);
                            const values: unknown[] = [];
                            const clauses = Object.entries(filter).map(([key, value]) => {
                                if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(key))
                                    throw new AppError("Invalid query field");
                                const expression = columns.has(key) ? `"${key}"` : `("document"->>'${key}')`;
                                if (value === null)
                                    return `${expression} IS NULL`;
                                values.push(columns.has(key) ? value : String(value));
                                return `${expression}=$${values.length}`;
                            });
                            const rows = await sql.$queryRawUnsafe<{
                                count: bigint;
                            }[]>(`SELECT count(*) AS count FROM "${SQL_TABLES[table]}"${clauses.length ? " WHERE " + clauses.join(" AND ") : ""}`, ...values);
                            return Number(rows[0]!.count);
                        },
                        async get<K extends Table>(table: K, id: string) {
                            const rows = await sql.$queryRawUnsafe<{
                                document: Tables[K];
                            }[]>(`SELECT "document" FROM "${SQL_TABLES[table]}" WHERE "id"=$1`, id);
                            return rows[0] ? storedDocument(table, rows[0].document) : null;
                        },
                        async find<K extends Table>(table: K, filter: Partial<Tables[K]>, options?: import("./repository").QueryOptions) {
                            const limit = queryLimit(options);
                            const entries = Object.entries(filter), values: unknown[] = [];
                            const indexed: Partial<Record<Table, string[]>> = { appointmentSlots:["businessId","requestId","resourceId","status"], operations: ["businessId", "kind", "state", "availableAt"], push: ["businessId", "accountId", "sessionHash", "endpointHash", "active"], accounts: ["email"], sessions: ["accountId", "tokenHash", "expiresAt"], tokens: ["hash", "purpose", "expiresAt"], businesses: ["ownerId", "slug", "status"], offerings: ["businessId", "resourceId"], resources: ["businessId"], requests: ["businessId", "offeringId", "mode", "status", "idempotencyKey"], allocations: ["businessId", "requestId", "resourceId", "status"], snapshots: ["businessId", "requestId"], events: ["businessId", "requestId", "providerId"], outbox: ["businessId", "key", "state"], media: ["businessId"], audits: ["businessId", "requestId"], refunds: ["businessId", "requestId", "paymentId", "state"] };
                            const clauses = entries.map(([key, value]) => {
                                if (key === "id" || indexed[table]?.includes(key)) {
                                    if (value === null)
                                        return `"${key}" IS NULL`;
                                    values.push(value);
                                    return `"${key}"=$${values.length}`;
                                }
                                if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(key))
                                    throw new AppError("Invalid query field");
                                if (value === null)
                                    return `("document"->>'${key}') IS NULL`;
                                values.push(String(value));
                                return `("document"->>'${key}')=$${values.length}`;
                            });
                            if (options?.containsPhoto) {
                                values.push(JSON.stringify([options.containsPhoto]));
                                clauses.push(`(${table==="operations"?'"document"->\'payload\'':'"document"'}->'photos') @> $${values.length}::jsonb`);
                            }
                            if (options?.oneOf) {
                                const { field, values: matches } = options.oneOf;
                                if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(field) || matches.length > 200)
                                    throw new AppError("Invalid query set");
                                const expression = field === "id" || indexed[table]?.includes(field) ? `"${field}"` : `("document"->>'${field}')`;
                                const positions = matches.map(value => { values.push(value); return `$${values.length}`; });
                                clauses.push(positions.length ? `${expression} IN (${positions.join(",")})` : "FALSE");
                            }
                            if (options?.afterId) {
                                if (options.orderBy) {
                                    if (!options.afterValue)
                                        throw new AppError("Invalid query cursor");
                                    values.push(options.orderBy==="availableAt"?new Date(options.afterValue):options.afterValue, options.afterId);
                                    clauses.push(options.orderBy==="availableAt"?`("availableAt","id") > ($${values.length - 1},$${values.length})`:`("document"->>'createdAt',"id") < ($${values.length - 1},$${values.length})`);
                                }
                                else {
                                    values.push(options.afterId);
                                    clauses.push(`"id">$${values.length}`);
                                }
                            }
                            const rangeColumns = new Set(Object.keys(indexedColumns(table, {} as Tables[K])));
                            for (const range of options?.ranges ?? []) {
                                // Field names are validated and quoted; no untrusted identifier interpolation.
                                if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(range.field))
                                    throw new AppError("Invalid query field");
                                const expression = rangeColumns.has(range.field) ? `"${range.field}"` : `("document"->>'${range.field}')`;
                                if (range.operator === "notNull")
                                    clauses.push(`${expression} IS NOT NULL`);
                                else {
                                    const operator = { lt: "<", lte: "<=", gt: ">", gte: ">=", ne: "<>" }[range.operator];
                                    if (!operator || range.value === undefined)
                                        throw new AppError("Invalid query range");
                                    values.push(rangeColumns.has(range.field) && ["start", "end", "expiresAt", "availableAt"].includes(range.field) ? new Date(range.value) : range.value);
                                    clauses.push(`${expression}${operator}$${values.length}`);
                                }
                            }
                            values.push(limit + (options?.limit ? 0 : 1));
                            const rows = await sql.$queryRawUnsafe<{
                                document: Tables[K];
                            }[]>(`SELECT "document" FROM "${SQL_TABLES[table]}"${clauses.length ? " WHERE " + clauses.join(" AND ") : ""} ORDER BY ${options?.orderBy==="availableAt"?'"availableAt" ASC,"id" ASC':options?.orderBy ? `("document"->>'createdAt') DESC,"id" DESC` : '"id"'} LIMIT $${values.length}`, ...values);
                            if (!options?.limit && rows.length > limit)
                                throw new AppError("Collection requires pagination", 503);
                            return rows.map(r => storedDocument(table, r.document));
                        },
                        async put<K extends Table>(table: K, row: Tables[K]) {
                            const fields = { id: row.id, ...indexedColumns(table, row), document: JSON.stringify(row) }, names = Object.keys(fields), values = Object.values(fields);
                            const placeholders = names.map((key, i) => `$${i + 1}${key === "document" ? "::jsonb" : ""}`);
                            const immutable = ["snapshots", "events", "audits"].includes(table);
                            const update = immutable ? "" : ' ON CONFLICT ("id") DO UPDATE SET ' + names.filter(n => n !== "id").map(n => `"${n}"=EXCLUDED."${n}"`).join(",");
                            try {
                                await sql.$executeRawUnsafe(`INSERT INTO "${SQL_TABLES[table]}" (${names.map(n => '"' + n + '"').join(",")}) VALUES (${placeholders.join(",")})${update}`, ...values);
                            }
                            catch (error) {
                                if (immutable && error instanceof Prisma.PrismaClientKnownRequestError && ["23505", "23514"].includes(String(error.meta?.code)))
                                    throw new AppError("Immutable or invalid historical record", 409);
                                throw error;
                            }
                        },
                        async remove(table, id) {
                            if(table==="operations"){const row=await tx.get("operations",id);if(["RECEIPT_STATE","RECEIPT_KEY_REVOCATION"].includes(row?.kind??""))throw new AppError("Receipt revocation evidence cannot be deleted",409);}
                            if (["snapshots", "events", "audits", "requests", "refunds"].includes(table))
                                throw new AppError("Historical record cannot be deleted", 409);
                            await sql.$executeRawUnsafe(`DELETE FROM "${SQL_TABLES[table]}" WHERE "id"=$1`, id);
                        },
                    };
                    return fn(tx);
                }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5000, timeout: 15000 });}finally{release();}
            }
            catch (error) {
                if (isRetryableTransactionError(error) && attempt < 7 && performance.now()-started<12000) {
                    this.onRetry();
                    await new Promise(resolve => setTimeout(resolve, Math.min(1000, 25 * 2 ** attempt) + Math.random() * 100));
                    continue;
                }
                if(isRetryableTransactionError(error))throw new AppError("The service is busy. Please try again.",503);
                throw error;
            }
        }
        throw new AppError("Transaction retry exhausted", 503);
    }
}
/** Raw SQL reports PostgreSQL SQLSTATE inside P2010, unlike Prisma model writes. */
export function isRetryableTransactionError(error: unknown): boolean {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError))
        return false;
    return error.code === "P2034" || error.code === "P2028" && typeof error.meta?.error==="string" && /^Unable to start a transaction in the given time\.?$/.test(error.meta.error) || error.code === "P2010" && ["40001", "40P01", "55P03", "57014"].includes(String(error.meta?.code));
}
