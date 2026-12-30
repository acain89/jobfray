import type {ReactNode} from "react";
import {AdminApplication} from "@/components/admin/AdminApplication";
import "./admin.css";
export const metadata={title:"JobFray Admin",robots:{index:false,follow:false}};
export default function AdminLayout({children}:{children:ReactNode}){return <AdminApplication>{children}</AdminApplication>;}
