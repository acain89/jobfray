/** JSON dictionaries may contain legacy identifiers that collide with Object.prototype. */
export function publicCoverageRadius(geography:{coverage:Readonly<Record<string,number>>}|undefined,id:string):number|undefined {
 if(!geography||!Object.hasOwn(geography.coverage,id))return undefined;
 const radius=geography.coverage[id];return typeof radius==="number"&&Number.isFinite(radius)&&radius>=0.01&&radius<=500?radius:undefined;
}
