export function readablePhone(value:string){const digits=value.replace(/\D/g,"");return /^1[2-9]\d{9}$/.test(digits)?`(${digits.slice(1,4)}) ${digits.slice(4,7)}-${digits.slice(7)}`:value;}
export function appointmentDate(value:string,zone:string){return new Date(value).toLocaleDateString("en-US",{timeZone:zone,weekday:"short",month:"short",day:"numeric",year:"numeric"});}
export function appointmentTime(value:string,zone:string){return new Date(value).toLocaleTimeString("en-US",{timeZone:zone,hour:"numeric",minute:"2-digit",timeZoneName:"short"});}
