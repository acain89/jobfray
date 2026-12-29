import {AppError} from "./validation";
/** Freeze geographic edits during reader-first rollout without stopping existing bookings or workers. */
export function assertGeographyWritesAllowed(env:Readonly<Record<string,string|undefined>>=process.env){
 if(env.JOBFRAY_GEOGRAPHY_WRITES_PAUSED!==undefined&&!["0","1"].includes(env.JOBFRAY_GEOGRAPHY_WRITES_PAUSED))throw new AppError("Invalid geography write configuration",503);
 if(env.JOBFRAY_GEOGRAPHY_WRITES_PAUSED==="1")throw new AppError("Location settings are temporarily unavailable. Your saved information is unchanged. Please try again shortly.",503);
}
