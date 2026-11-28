import type {Snapshot} from "./model";
import type {AcceptedQuote} from "../domain/quotes";
export type CustomerSnapshot=Omit<Snapshot,"acceptedQuote">&{acceptedQuote?:Omit<AcceptedQuote,"radiusMiles">};
/** Stored accepted terms remain immutable; the private operational radius is not a customer disclosure. */
export function customerSnapshot(snapshot:Snapshot):CustomerSnapshot{const {acceptedQuote,...facts}=snapshot;if(!acceptedQuote)return facts;const {radiusMiles,...publicQuote}=acceptedQuote;void radiusMiles;return {...facts,acceptedQuote:publicQuote};}
export function customerResult<T extends {snapshot:Snapshot}>(result:T){return {...result,snapshot:customerSnapshot(result.snapshot)};}
