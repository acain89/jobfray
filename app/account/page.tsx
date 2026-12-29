import type {Metadata} from "next";
import {AccountAccess} from "@/components/core/AccountAccess";
export const metadata:Metadata={robots:{index:false,follow:false}};
export default function AccountPage(){return <AccountAccess/>;}
