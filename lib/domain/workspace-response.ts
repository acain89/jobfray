import type {workspace} from "../core/business";
type Workspace=Awaited<ReturnType<typeof workspace>>;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
export function workspaceResponse(value:unknown):Workspace{
 if(!object(value)||!object(value.account)||typeof value.account.id!=="string"||typeof value.account.email!=="string"||!["offerings","resources","requests","snapshots"].every(k=>Array.isArray(value[k]))||!(value.business===null||object(value.business)&&typeof value.business.id==="string"&&typeof value.business.name==="string"&&typeof value.business.slug==="string"&&["DRAFT","PUBLISHED","SUSPENDED"].includes(String(value.business.status))&&object(value.business.draft)&&object(value.business.draft.theme))||!(value.offerings as unknown[]).every(o=>object(o)&&typeof o.id==="string"&&Array.isArray(o.configurations))||!(value.resources as unknown[]).every(r=>object(r)&&typeof r.id==="string"&&object(r.hours)))throw Error("Invalid workspace response");
 return value as Workspace;
}
