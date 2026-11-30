/* eslint-disable @next/next/no-img-element -- Same-origin private preview media uses session authorization. */
export function businessInitials(name:string){return name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(word=>Array.from(word).find(c=>/\p{L}|\p{N}/u.test(c))??"").join("").toLocaleUpperCase()||"B";}
export function BusinessMark({name,image,preview=false}:{name:string;image?:string|null|undefined;preview?:boolean}){
 return image?<img className="business-mark" src={image} alt={name+" logo"} width={112} height={96}/>:<div className={"business-mark "+(preview?"logo-placeholder":"business-initials")} role="img" aria-label={preview?"Your logo":name+" initials"}>{preview?"Your logo":businessInitials(name)}</div>;
}
