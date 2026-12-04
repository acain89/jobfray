import type { Geocoder, Point } from "../core/providers";
import { LocationError } from "../domain/location";
import { AppError } from "../core/validation";
import { request, object, networkTransport, type Transport } from "./http";
import { ProviderFailure } from "./provider-failure";

/** US-only forward geocoding. Never cache private addresses or retain provider payloads. */
export class GeocodioAdapter implements Geocoder {
    private cache = new Map<string, { point: Point; expires: number }>();

    constructor(
        private apiKey: string,
        private transport: Transport = networkTransport,
        private clock: () => number = Date.now,
    ) {
        if (!apiKey || apiKey.includes("PLACEHOLDER") || /[\r\n]/.test(apiKey))
            throw new Error("Geocodio server API key required");
    }

    private async lookup(query: string, kind: "zip" | "address", expectedZip?:string,customerAddress=false): Promise<Point> {
        const hit = kind === "zip" ? this.cache.get(query) : undefined;
        if (hit && hit.expires > this.clock()) return { ...hit.point };
        const params = new URLSearchParams({ country: "USA", limit: "2" });
        params.set(kind === "zip" ? "postal_code" : "q", query);
        let resultCount:number|undefined,eligibleCount:number|undefined,postalMismatches=0,bestAccuracy=0;
        const precisionTypes=new Set<string>();
        try {
            const data=object(await request(this.transport,"https://api.geocod.io/v2.1/geocode?"+params,{method:"GET",headers:{Authorization:"Bearer "+this.apiKey,Accept:"application/json"}}));
            if(!Array.isArray(data.results))throw new LocationError("LOCATION_PROVIDER_RESPONSE","Location verification returned an invalid provider response. Please retry later.",502);
            resultCount=data.results.length;
            if(!resultCount)throw new LocationError("LOCATION_NOT_FOUND",kind==="zip"?"ZIP location could not be found. Check the ZIP code and retry.":"Service address could not be found. Check the street address, city, and ZIP code.");
            const candidates=data.results.map(input=>{
                const result=object(input),components=object(result.address_components),location=object(result.location);
                if(typeof components.country==="string"&&components.country!=="US")throw new LocationError("LOCATION_INSUFFICIENT_PRECISION","This location is outside supported US coverage.");
                if(components.country!=="US"||typeof location.lat!=="number"||typeof location.lng!=="number"||!Number.isFinite(location.lat)||!Number.isFinite(location.lng)||Math.abs(location.lat)>90||Math.abs(location.lng)>180)
                    throw new LocationError("LOCATION_PROVIDER_RESPONSE","Location verification returned an invalid provider response. Please retry later.",502);
                if(typeof result.accuracy!=="number"||!Number.isFinite(result.accuracy)||result.accuracy>1||result.accuracy<0)throw new LocationError("LOCATION_PROVIDER_RESPONSE","Location verification returned an invalid provider response. Please retry later.",502);
                bestAccuracy=Math.max(bestAccuracy,result.accuracy);precisionTypes.add(["rooftop","point","range_interpolation","place","street_center","nearest_rooftop_match","intersection","county","state"].includes(String(result.accuracy_type))?String(result.accuracy_type):"other");
                if(customerAddress&&(result.accuracy<0.9||!["rooftop","point","range_interpolation"].includes(String(result.accuracy_type))||typeof components.number!=="string"||!components.number||typeof components.street!=="string"||!components.street))return null;
                if(result.accuracy<0.9)
                    throw new LocationError("LOCATION_INSUFFICIENT_PRECISION","Location could not be verified precisely enough. Check the address and ZIP code.");
                if(kind==="zip"){
                    if(components.postal_code!==query||result.accuracy_type!=="place")throw new LocationError("LOCATION_POSTAL_MISMATCH","ZIP location could not be verified. Check the ZIP code and retry.");
                }else{
                    if(!["rooftop","point","range_interpolation"].includes(String(result.accuracy_type))||typeof components.number!=="string"||!components.number||typeof components.street!=="string"||!components.street)
                        throw new LocationError("LOCATION_INSUFFICIENT_PRECISION","Exact address could not be verified. Enter a complete street address, city, and ZIP code.");
                    if(expectedZip&&components.postal_code!==expectedZip){if(customerAddress){postalMismatches++;return null;}throw new LocationError("LOCATION_POSTAL_MISMATCH","The verified address does not match your ZIP code. Check the street address, city, and ZIP code.");}
                }
                const street=components.formatted_street??[components.predirectional,components.street,components.suffix,components.postdirectional].filter(x=>typeof x==="string"&&x).join(" ");
                const parts=[components.country,components.state_province,components.city,components.postal_code,components.number,street];
                const identity=parts.every(p=>typeof p==="string"&&p.trim())?parts.map(p=>String(p).normalize("NFKC").trim().toLowerCase().replace(/[.,]/g,"").replace(/\s+/g," ")).join("|"):null;
                return {point:{latitude:location.lat,longitude:location.lng},state:components.state_province,identity};
            }).filter((candidate):candidate is NonNullable<typeof candidate>=>candidate!==null);
            eligibleCount=candidates.length;
            if(!eligibleCount&&postalMismatches)throw new LocationError("LOCATION_POSTAL_MISMATCH","The verified address does not match your ZIP code. Check the street address, city, and ZIP code.");
            if(!eligibleCount)throw new LocationError("LOCATION_INSUFFICIENT_PRECISION","Exact address could not be verified precisely enough. Check the full street address, city, state, and ZIP code.");
            // Geocodio orders candidates by accuracy. ZIP place results for one exact
            // postal district use its first verified centroid; they are not street candidates.
            // Private operating addresses require one full canonical address, with every
            // candidate meeting the precise-address/accuracy requirements. Customer addresses
            // compare only candidates meeting those same gates; a weak fallback must not veto an exact result.
            if(kind==="zip"&&candidates.length>1){
                if(new Set(candidates.map(c=>c.state)).size!==1||typeof candidates[0]!.state!=="string"||!/^[A-Z]{2}$/.test(candidates[0]!.state))throw new LocationError("LOCATION_AMBIGUOUS","ZIP location has conflicting regions. Check the ZIP code or retry later.");
            }else if(candidates.length>1&&(candidates.some(c=>c.identity===null)||new Set(candidates.map(c=>c.identity)).size!==1))throw new LocationError("LOCATION_AMBIGUOUS","More than one service address matched. Add the full street address, city, and ZIP code.");
            const point=candidates[0]!.point;
            if(kind==="zip"){
                if(this.cache.size>=256)this.cache.delete(this.cache.keys().next().value!);
                this.cache.set(query,{point:{...point},expires:this.clock()+86400000});
            }
            if(resultCount>1)console.info(JSON.stringify({event:"jobfray.geocoding.result",kind,resultCount,outcome:"verified"}));
            return point;
        }catch(error){
            let failure:LocationError;
            if(error instanceof LocationError)failure=error;
            else if(error instanceof ProviderFailure&&error.code==="PROVIDER_INVALID_REQUEST")failure=new LocationError("LOCATION_PROVIDER_RESPONSE","Address verification is temporarily unavailable. Please try again.",502);
            else if(error instanceof ProviderFailure&&error.code==="PROVIDER_AUTHORIZATION")failure=new LocationError("LOCATION_PROVIDER_AUTHORIZATION","Location verification needs provider configuration attention. Please try again later.",502);
            else if(error instanceof AppError&&error.status===502)failure=new LocationError("LOCATION_PROVIDER_RESPONSE","Location verification returned an invalid provider response. Please retry later.",502);
            else failure=new LocationError("LOCATION_PROVIDER_UNAVAILABLE","Location verification is temporarily unavailable. Please retry later.",503);
            console.warn(JSON.stringify({event:"jobfray.geocoding.failure",kind,code:failure.code,...(resultCount===undefined?{}:{resultCount}),...(eligibleCount===undefined?{}:{eligibleCount}),bestAccuracy,precisionTypes:[...precisionTypes]}));
            throw failure;
        }
    }

    async zip(zip: string): Promise<Point> {
        if (zip.length !== 5 || !/^\d{5}$/.test(zip)) throw new AppError("Enter a ZIP code");
        return this.lookup(zip, "zip");
    }

    async address(address: string, context?:{city:string;zip:string}): Promise<Point> {
        if (address.length < 8 || address.length > 250 || /https?:\/\/|[\r\n\0]/i.test(address))
            throw new AppError("Enter a service address");
        const normalized=address.normalize("NFKC").trim().replace(/\s+/g," ").replace(/(\b(?:apt|apartment|unit|suite|ste)\.?\s*#?\s*([a-z0-9-]+))\s*,\s*\2(?=\s*(?:,|$))/i,"$1"),parts=[normalized];
        if(context){
            if(!/^\d{5}$/.test(context.zip)||!context.city.trim()||context.city.length>100)throw new AppError("Enter a city and five-digit ZIP code");
            if(!address.toLowerCase().includes(context.city.trim().toLowerCase()))parts.push(context.city.trim());
            if(!new RegExp("\\b"+context.zip+"(?:-\\d{4})?\\s*$").test(address))parts.push(context.zip);
        }
        const suppliedZip=normalized.match(/\b(\d{5})(?:-\d{4})?(?:\s*,?\s*(?:USA|US|United States))?\s*$/i)?.[1];
        if(!context&&!suppliedZip)throw new AppError("Enter the full service address, including city, state, and ZIP code.");
        return this.lookup(parts.join(", "), "address",context?.zip??suppliedZip,!context);
    }
}
