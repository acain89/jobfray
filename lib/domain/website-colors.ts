export const PAGE_COLORS=["#FFFFFF","#F7F5EF","#F2E8D9","#E4E7EB","#D5E5DC","#DCEAF5","#E5DFF2","#F3DEE4","#F4E1CF","#D9E4E7","#BCCDD5","#C4D2B9","#D2C6B8","#A8B8C8","#B4B0C8","#CDAEB4","#95A9A4","#8E9EAF","#7D8B9A","#697A83"];
export const COMPONENT_COLORS=["#FFFFFF","#EDEFF2","#C9D8E5","#B9D9CE","#B9C6E9","#D6C3E3","#E8BCC8","#F1CFAD","#E7D99D","#B8D5D9","#8BA7BD","#739D8D","#9295BC","#B08CA9","#C18E7B","#A89C69","#5D8295","#647A67","#676C8B","#58636F"];
export const TRIM_COLORS=["#183F36","#233C60","#62344E","#69412B","#314A4C","#494063","#172331","#374151","#185B78","#147D80","#2563A6","#6555A5","#9A3D4A","#A65D32","#927327","#557D55","#527E99","#8575A1","#B26D82","#718B8B"];
export const HISTORICAL_COMPONENT_COLORS=["#ACE1AF","#A9CBE8","#E9BC8C","#D1B4DF","#E5A8AB","#90C9C5","#E8D58B","#AEB9CC","#D1B8A0"];
function luminance(hex:string){const values=hex.slice(1).match(/../g)?.map(value=>{const channel=parseInt(value,16)/255;return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;});return values?0.2126*values[0]!+0.7152*values[1]!+0.0722*values[2]!:0;}
export function contrastRatio(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);}
export function foreground(background:string){if(contrastRatio(background,"#172331")>=4.5)return "#172331";return contrastRatio(background,"#000000")>=4.5?"#000000":"#FFFFFF";}
export function headingColor(background:string,accent:string){return contrastRatio(background,accent)>=4.5?accent:foreground(background);}

/** Subtly distinct description surface, with independently readable text on every palette. */
export function descriptionSurface(background:string){
 const channels=(value:string)=>value.slice(1).match(/../g)!.map(v=>parseInt(v,16));
 const base=channels(background),accent=channels(foreground(background));
 const surface="#"+base.map((v,i)=>Math.round(v*.94+accent[i]!*.06).toString(16).padStart(2,"0")).join("");
 return {background:surface,ink:foreground(surface)};
}
