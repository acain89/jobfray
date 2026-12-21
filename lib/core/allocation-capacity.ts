import type {Allocation} from "./model";
import type {BusinessId,OwnerId,ResourceId} from "../domain/types";
import {assertCapacity} from "../domain/capacity";
import {AppError} from "./validation";
export function capacity(existing: Allocation[], candidate: Allocation, limit: number, now: Date) {
    const project = (a: Allocation) => ({ id: a.id, businessId: a.businessId as BusinessId, requestId: a.requestId, resourceId: a.resourceId as ResourceId, startsAt: a.start, endsAt: a.end, units: a.units, status: a.status, holdExpiresAt: a.expiresAt });
    const overlapping = existing.filter(a => Date.parse(a.end) > Date.parse(candidate.start) && Date.parse(a.start) < Date.parse(candidate.end));
    try {
        assertCapacity({ businessId: candidate.businessId as BusinessId, ownerId: "verified-public-allocation" as OwnerId }, { id: candidate.resourceId as ResourceId, businessId: candidate.businessId as BusinessId, name: "Shared capacity", capacity: limit, timeZone: "UTC" }, overlapping.map(project), project(candidate), now);
    }
    catch {
        throw new AppError("That capacity is no longer available. Choose another period.", 409);
    }
}
