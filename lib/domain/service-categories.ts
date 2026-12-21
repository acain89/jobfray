import {InputError} from "./validation";
export const SERVICE_CATEGORIES=[
 {id:"automotive",label:"Automotive"},{id:"handyman",label:"Handyman & General Repair"},
 {id:"landscaping",label:"Lawn & Landscaping"},{id:"tree-services",label:"Tree Services"},
 {id:"pressure-washing",label:"Pressure Washing"},{id:"cleaning",label:"Cleaning Services"},
 {id:"moving",label:"Moving & Hauling"},{id:"painting",label:"Painting"},
 {id:"construction",label:"Construction & Remodeling"},{id:"plumbing",label:"Plumbing"},
 {id:"electrical",label:"Electrical"},{id:"hvac",label:"Heating & Cooling"},
 {id:"beauty",label:"Hair & Beauty"},{id:"wellness",label:"Fitness & Wellness"},
 {id:"pets",label:"Pet Services"},{id:"food",label:"Food & Catering"},
 {id:"photography",label:"Photography & Video"},{id:"events",label:"Events & Entertainment"},
 {id:"technology",label:"Technology & Electronics"},{id:"tutoring",label:"Tutoring & Lessons"},
 {id:"other",label:"Other"}
] as const;
export type ServiceCategory=typeof SERVICE_CATEGORIES[number]["id"];
export function isServiceCategory(value:unknown):value is ServiceCategory{return SERVICE_CATEGORIES.some(category=>category.id===value);}
export function serviceCategory(value:unknown):ServiceCategory{if(!isServiceCategory(value))throw new InputError("Choose a service type.");return value;}
export function serviceCategoryLabel(value:string):string{return SERVICE_CATEGORIES.find(category=>category.id===value)?.label??"Other";}
