import { record, keys, InputError } from "./validation";
export const DECLARATION_CHOICES = ["YES", "NO", "NOT_APPLICABLE"] as const;
export type DeclarationChoice = typeof DECLARATION_CHOICES[number];
export interface Declaration { answer: DeclarationChoice; confirmedAt: string }
export interface Declarations { licensed: Declaration; insured: Declaration }
export function declarationChoice(value: unknown): DeclarationChoice {
    if (!DECLARATION_CHOICES.some(c=>c===value)) throw new InputError("Choose Yes, No or Not applicable for each declaration");
    return value as DeclarationChoice;
}
export function declarations(input: unknown): Declarations {
    const v=record(input);keys(v,["licensed","insured"]);
    const parse=(value:unknown):Declaration=>{const d=record(value);keys(d,["answer","confirmedAt"]);if(typeof d.confirmedAt!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(d.confirmedAt)||!Number.isFinite(Date.parse(d.confirmedAt))||new Date(d.confirmedAt).toISOString()!==d.confirmedAt)throw new InputError("Invalid declaration confirmation time");return {answer:declarationChoice(d.answer),confirmedAt:d.confirmedAt};};
    return {licensed:parse(v.licensed),insured:parse(v.insured)};
}
export function confirmDeclarations(licensed:DeclarationChoice,insured:DeclarationChoice,now:Date,previous?:Declarations):Declarations {
    const confirm=(answer:DeclarationChoice,old:Declaration|undefined):Declaration=>old?.answer===answer?old:{answer,confirmedAt:now.toISOString()};
    return {licensed:confirm(licensed,previous?.licensed),insured:confirm(insured,previous?.insured)};
}
export function publicDeclarations(value?:Declarations) { return {licensed:value?.licensed.answer==="YES",insured:value?.insured.answer==="YES"}; }
