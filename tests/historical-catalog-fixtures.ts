import { randomUUID } from "node:crypto";
import type { Repository } from "../lib/core/repository";
import { offering } from "../lib/core/validation";
import type { Business } from "../lib/core/model";
export interface HistoricalCatalogRepository extends Repository { acceptServiceCatalog?: () => Promise<void> }
export async function seedHistoricalCatalog(repo: Repository, business: Business, modes: Business["modes"], input: unknown) {
    delete business.workerOnboardingVersion;
    const row = offering(input, business.id, randomUUID());
    await repo.transaction([], async tx => { await tx.put("businesses", { ...business, modes }); await tx.put("offerings", row); });
    business.modes = modes;
    return row;
}
export async function acceptServiceCatalog(repo: HistoricalCatalogRepository) { await repo.acceptServiceCatalog?.(); }

/** Synthetic pre-policy configuration changes used only to exercise retained legacy readers. */
export async function replaceHistoricalOffering(repo: Repository, input: unknown, businessId: string, id: string) {
    const row = offering(input, businessId, id);
    await repo.transaction([], async tx => { const old = await tx.get("offerings", id); if (!old || old.businessId !== businessId || old.catalogVersion) throw Error("Not a historical fixture"); await tx.put("offerings", row); });
    return row;
}
