// Explicit synthetic owner confirmation for HTTP fixtures; no inferred production coverage.
export async function confirmBrowserGeography(post,get,businessId){
 const state=await get("workspace"),b=state.business;if(!b||b.id!==businessId)throw Error("Synthetic owner scope mismatch");
 const coverage=Object.fromEntries(state.offerings.filter(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE"))).map(o=>[o.id,8]));
 await post("public-geography",{businessId,zip:"78701",coverage,revision:b.revision,confirmed:true});
}
