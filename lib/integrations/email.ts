import {ProviderFailure} from "./provider-failure";
import type { NotificationTransport } from "../core/providers";
import type { Outbox } from "../core/model";
import { AppError, email as validateEmail } from "../core/validation";
import { request, object, text, networkTransport, type Transport } from "./http";
const escape = (v: string) => v.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export class ResendAdapter implements NotificationTransport {
    constructor(private key: string, private sender: string, private origin: string, private transport: Transport = networkTransport) { if (/[\r\n]/.test(sender) || new URL(origin).protocol !== "https:")
        throw new Error("Invalid sender configuration"); }
    async send(item: Outbox,context?:{confirmationDetails?:string}) {
        if (item.channel !== "EMAIL")
            throw new AppError("Email channel required");
        try{validateEmail(item.destination);}catch{throw new ProviderFailure("INVALID_EMAIL_DESTINATION",false);}
        const accountLink = (item.kind === "QUOTE_BOOKING_CONFIRMED" || item.kind === "RECEIPT_ACCESS") ? "/confirmation#access=" : item.kind === "FREE_QUOTE_RESPONSE" ? "/quote#access=" : item.kind === "VERIFY_EMAIL" ? "/verify-email#token=" : item.kind === "RESET_PASSWORD" ? "/reset-password#token=" : null;
        const title = item.kind === "RECEIPT_ACCESS" ? "Your protected JobFray booking access" : item.kind.startsWith("APPOINTMENT_CHANGED") ? "Your JobFray appointment was updated" : item.kind === "QUOTE_BOOKING_CONFIRMED" ? "Your JobFray appointment is confirmed" : item.kind === "FREE_QUOTE_RESPONSE" ? "Your free JobFray quote is ready" : item.kind === "FREE_QUOTE_SUBMITTED" ? "New free JobFray quote request" : item.kind === "VERIFY_EMAIL" ? "Verify your JobFray email" : item.kind === "RESET_PASSWORD" ? "Reset your JobFray password" : item.kind === "SECURITY" ? "JobFray account security" : "New confirmed JobFray request";
        const content = (context?.confirmationDetails?context.confirmationDetails+"\n\n":"")+(item.kind==="VERIFY_EMAIL"?"Click here to verify your email for JobFray\n"+this.origin+accountLink+encodeURIComponent(item.body):accountLink ? "Open this secure link: " + this.origin + accountLink + encodeURIComponent(item.body) : item.body + (item.kind==="APPOINTMENT_CHANGED_CUSTOMER"?"":"\n" + this.origin + "/dashboard"));
        const result = object(await request(this.transport, "https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + this.key, "Content-Type": "application/json", "Idempotency-Key": item.key }, body: JSON.stringify({ from: this.sender, to: [item.destination], subject: title, text: content, html: item.kind==="VERIFY_EMAIL"?"<h1>"+escape(title)+'</h1><p><a style="font-size:18px;font-weight:bold" href="'+escape(this.origin+accountLink+encodeURIComponent(item.body))+'">Click here to verify your email for JobFray</a></p>':"<h1>" + escape(title) + "</h1><p>" + escape(content).replace(/\n/g, "<br>") + "</p>"+(accountLink?'<p><a href="'+escape(this.origin+accountLink+encodeURIComponent(item.body))+'">'+(item.kind==="FREE_QUOTE_RESPONSE"?"View your protected quote":(item.kind==="QUOTE_BOOKING_CONFIRMED"||item.kind==="RECEIPT_ACCESS")?"View your protected booking":"Open secure account link")+'</a></p>':'') }) }));
        return {providerId:text(result.id)};
    }
}
