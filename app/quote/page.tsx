import { QuotePage } from "@/components/core/QuotePage";
import { checkoutEnabled,sandboxEnabled } from "@/lib/core/runtime";
export const dynamic="force-dynamic";
export const metadata={title:"Your JobFray quote",robots:{index:false,follow:false},referrer:"no-referrer"};
export default function Page(){return <QuotePage sandbox={sandboxEnabled()} checkout={sandboxEnabled()||checkoutEnabled()}/>;}
