import {AppError} from "./validation";
import type { Transaction,QueryOptions } from "./repository";
import type { Allocation,Business } from "./model";
export async function appointmentCapacity(tx:Transaction,filter:Partial<Allocation>,options?:QueryOptions){return [...await tx.find("allocations",filter,options),...await tx.find("appointmentSlots",filter,options)];}
export async function releaseAppointmentCapacity(tx:Transaction,businessId:string,requestId:string){for(const table of ["allocations","appointmentSlots"] as const)for(const a of await tx.find(table,{businessId,requestId}))if(a.status!=="RELEASED")await tx.put(table,{...a,status:"RELEASED",expiresAt:null});}

/** Translate legacy service obligations only in memory; historical rows stay immutable. */
export function projectSchedulingCapacity(b:Pick<Business,"id"|"schedulingResourceId">,resourceId:string,allocations:Allocation[],serviceIds:ReadonlySet<string>){
 return allocations.filter(a=>a.businessId===b.id&&(a.resourceId===resourceId||b.schedulingResourceId===resourceId&&serviceIds.has(a.requestId))).map(a=>a.resourceId===resourceId?a:{...a,resourceId});
}
export async function schedulingCapacity(tx:Transaction,b:Pick<Business,"id"|"schedulingResourceId">,resourceId:string,options?:QueryOptions){
 if(b.schedulingResourceId!==resourceId)return appointmentCapacity(tx,{businessId:b.id,resourceId},options);
 const allocations=await appointmentCapacity(tx,{businessId:b.id},options),ids=[...new Set(allocations.filter(a=>a.resourceId!==resourceId).map(a=>a.requestId))];
 if(allocations.length>=10000)throw new AppError("Availability is temporarily unavailable. Refine the requested period.",503);
 const requests=ids.length?await tx.find("requests",{businessId:b.id,mode:"SERVICE"},{oneOf:{field:"id",values:ids}}):[];
 return projectSchedulingCapacity(b,resourceId,allocations,new Set(requests.map(r=>r.id)));
}

/** One canonical pool for all service offerings, including businesses not yet saved in the new UI. */
export async function serviceSchedulingResource(tx:Transaction,b:Business){
 const resource=b.schedulingResourceId?await tx.get("resources",b.schedulingResourceId):(await tx.find("resources",{businessId:b.id},{limit:1}))[0];
 if(!resource||resource.businessId!==b.id)throw new AppError("Appointment schedule unavailable",409);
 return {business:{...b,schedulingResourceId:resource.id},resource};
}
