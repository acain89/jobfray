"use client";
import Image from "next/image";
import {useState} from "react";
import {WorkspaceDialog} from "./WorkspaceDialog";
export function ServicePhotos({photos,name}:{photos:readonly string[];name:string}){
 const [selected,setSelected]=useState<string|null>(null);
 if(!photos.length)return null;
 return <><div className="service-photos" aria-label={name+" photographs"}>{photos.map((id,i)=><button type="button" key={id} aria-label={"View "+name+" photo "+(i+1)} onClick={()=>setSelected(id)}><Image unoptimized src={"/media/"+id} alt={name+", photo "+(i+1)} width={180} height={120} sizes="(max-width: 430px) 120px, 180px" loading="lazy"/></button>)}</div>{selected&&photos.includes(selected)&&<WorkspaceDialog title={name+" photograph"} onClose={()=>setSelected(null)}><Image className="service-photo-large" unoptimized src={"/media/"+selected} alt={name+", enlarged photograph"} width={1200} height={900} sizes="(max-width: 768px) 90vw, 720px"/></WorkspaceDialog>}</>;
}
