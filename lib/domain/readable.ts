export {displayPhone as readablePhone} from "./presentation";
export function appointmentDate(value:string,zone:string){return new Date(value).toLocaleDateString("en-US",{timeZone:zone,weekday:"short",month:"2-digit",day:"2-digit",year:"numeric"});}
export function appointmentTime(value:string,zone:string){return new Date(value).toLocaleTimeString("en-US",{timeZone:zone,hour:"numeric",minute:"2-digit",timeZoneName:"short"});}
