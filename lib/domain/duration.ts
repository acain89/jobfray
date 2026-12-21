/** Commit user-entered parts once; keep canonical integer total minutes. */
export function durationMinutes(hours:string,minutes:string,max:number){
 if(!/^\d*$/.test(hours)||!/^\d*$/.test(minutes))throw Error("Use whole hours and minutes.");
 const total=Number(hours||0)*60+Number(minutes||0);
 if(!Number.isSafeInteger(total)||total<0||total>max)throw Error("Choose a duration up to "+max+" minutes.");
 return total;
}
