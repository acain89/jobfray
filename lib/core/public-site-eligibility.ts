import type {Transaction} from "./repository";
import {slugFormat,hostSlug} from "../domain/website";
/** Indexed, constant-size lookups; directory participation is independent of website publication. */
export async function publishedBusiness(tx:Transaction,slug:string){
 if(!slugFormat(slug)||hostSlug(slug+".jobfray.com")!==slug)return null;
 const business=(await tx.find("businesses",{slug,status:"PUBLISHED"},{limit:1}))[0];if(!business?.published)return null;
 const account=await tx.get("accounts",business.ownerId);return account?.verifiedAt&&!account.deletedAt?business:null;
}
