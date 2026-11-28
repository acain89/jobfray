"use client";
import { useSyncExternalStore } from "react";
import { searchReturnPath } from "@/lib/domain/discovery-navigation";
const subscribe=()=>()=>{};
export function DiscoveryReturn({origin}:{origin:string}){const query=useSyncExternalStore(subscribe,()=>window.location.search,()=>"");return <a href={origin+searchReturnPath(new URLSearchParams(query).get("discovery"))}>Discover other local services</a>;}
