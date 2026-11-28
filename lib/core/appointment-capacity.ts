import type { Transaction,QueryOptions } from "./repository";
import type { Allocation } from "./model";
export async function appointmentCapacity(tx:Transaction,filter:Partial<Allocation>,options?:QueryOptions){return [...await tx.find("allocations",filter,options),...await tx.find("appointmentSlots",filter,options)];}
export async function releaseAppointmentCapacity(tx:Transaction,businessId:string,requestId:string){for(const table of ["allocations","appointmentSlots"] as const)for(const a of await tx.find(table,{businessId,requestId}))if(a.status!=="RELEASED")await tx.put(table,{...a,status:"RELEASED",expiresAt:null});}
