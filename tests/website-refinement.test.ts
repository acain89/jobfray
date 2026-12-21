import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {durationLabel,fulfillmentLabel,groupedHours,CURATED_COMPONENT_COLORS} from "../lib/domain/website-presentation";
import {content} from "../lib/core/validation";
import {EMPTY_CONTENT} from "../lib/core/model";
import {SiteView,COMPONENT_COLORS,PAGE_COLORS,TRIM_COLORS,type SiteData} from "../components/core/SiteView";
import {WeeklySchedule} from "../components/core/SetupFields";
import {foreground,headingColor} from "../lib/domain/website-colors";

test("human durations and fulfillment labels",()=>{
 for(const [minutes,label] of [[45,"45 minutes"],[60,"1 hour"],[135,"2 hours and 15 minutes"],[61,"1 hour and 1 minute"]] as const)assert.equal(durationLabel(minutes),label);
 assert.equal(fulfillmentLabel(["MOBILE"]),"\u2713 Mobile Only");assert.equal(fulfillmentLabel(["STOREFRONT"]),"\u2713 Storefront Only");assert.equal(fulfillmentLabel(["MOBILE","STOREFRONT"]),"\u2713 Mobile or Storefront");
});
test("group consecutive identical hours, including closed days and midnight intervals",()=>{
 const hours={weekly:{1:[{start:540,end:1020}],2:[{start:540,end:1020}],3:[{start:540,end:1020}],4:[{start:540,end:1020}],5:[{start:540,end:1020}]},exceptions:{},blocked:[]};
 assert.deepEqual(groupedHours(hours),[{days:"Mon\u2013Fri",hours:"9:00 AM \u2013 5:00 PM"},{days:"Sat\u2013Sun",hours:"Closed"}]);
 assert.deepEqual(groupedHours({weekly:{1:[{start:0,end:720},{start:780,end:1440}]},exceptions:{},blocked:[]})[0],{days:"Mon",hours:"12:00 AM \u2013 12:00 PM, 1:00 PM \u2013 12:00 AM (next day)"});
});
test("twenty curated theme options and historical explicit colors round trip",()=>{
 assert.equal(COMPONENT_COLORS.length,20);assert.equal(content({...EMPTY_CONTENT,theme:{...EMPTY_CONTENT.theme,componentColor:"#ACE1AF"}}).theme.componentColor,"#ACE1AF");
 for(const color of CURATED_COMPONENT_COLORS)assert.equal(content({...EMPTY_CONTENT,theme:{...EMPTY_CONTENT.theme,componentColor:color}}).theme.componentColor,color);
 assert.throws(()=>content({...EMPTY_CONTENT,theme:{...EMPTY_CONTENT.theme,componentColor:"#000000"}}));
 assert.equal(content(EMPTY_CONTENT).logo,undefined);assert.equal(content({...EMPTY_CONTENT,logo:null}).logo,null);
});
test("shared renderer shows explicit logo and concise cards, hides historical gallery and testimonials",()=>{
 const site:SiteData={id:"fixture",slug:"fixture",name:"Garden Studio",category:"landscaping",city:"Austin",timeZone:"UTC",address:null,content:{...EMPTY_CONTENT,logo:"explicit-logo",gallery:["historical-gallery"],testimonials:[{name:"Historical testimonial",text:"Historical text",genuine:true}]},offerings:[{id:"service",name:"Garden care",description:"Careful work",photos:[],configurations:[{mode:"SERVICE",price:{kind:"QUOTE_REQUIRED"},fulfillments:["MOBILE","STOREFRONT"],publicCoverageRadiusMiles:36.45,durationMinutes:135,bufferBefore:0,bufferAfter:0,noticeMinutes:0}]}]};
 for(const preview of [true,false]){const html=renderToStaticMarkup(createElement(SiteView,{site,preview}));for(const text of ["explicit-logo","Custom quote required.","Request Free Quote","2 hours and 15 minutes","Typical appointment duration:","Mobile or Storefront"])assert.ok(html.includes(text),text);for(const hidden of ["historical-gallery","Historical testimonial","Historical text","36.45","Check current availability"])assert.ok(!html.includes(hidden),hidden);}
 assert.equal(site.content.gallery[0],"historical-gallery");assert.equal(site.content.testimonials.length,1);
});
test("irregular storefront schedules begin in individual mode without rewriting intervals",()=>{
 const hours={weekly:{1:[{start:540,end:720},{start:780,end:1020}],2:[{start:600,end:1440}]},exceptions:{},blocked:[]};const before=structuredClone(hours);
 const html=renderToStaticMarkup(createElement(WeeklySchedule,{hours,onChange:()=>{throw Error("render must not change saved hours");}}));
 assert.ok(html.includes("Same hours for all selected days"));assert.ok(html.includes("Monday opens interval 2"));assert.ok(html.includes("Tuesday closes"));assert.deepEqual(hours,before);
});

test("every curated component/page and trim combination retains readable foreground contrast",()=>{
 const luminance=(hex:string)=>{const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return rgb[0]!* .2126+rgb[1]!* .7152+rgb[2]!* .0722;};
 const contrast=(a:string,b:string)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 for(const background of [...CURATED_COMPONENT_COLORS,...PAGE_COLORS]){assert.ok(contrast(foreground(background),background)>=4.5,background);for(const trim of TRIM_COLORS)assert.ok(contrast(headingColor(background,trim),background)>=4.5);}
 for(const trim of TRIM_COLORS)assert.ok(contrast(foreground(trim),trim)>=4.5,trim);
});
