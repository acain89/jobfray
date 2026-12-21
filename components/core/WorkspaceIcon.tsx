const paths={
 block:["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z","m6 6 12 12"],
 location:["M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z","M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"],
 phone:["m6 3 4 4-2 3 6 6 3-2 4 4-3 3C10 22 2 14 3 6l3-3Z"],
 email:["M3 5h18v14H3V5Z","m3 6 9 7 9-7"],
 calendar:["M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z","m8 15 2 2 5-5"],
 quote:["M4 3h16v14H9l-5 4V3Z","M8 7h8M8 11h5"],
 history:["M3 11a9 9 0 1 1 2 7M3 4v7h7","M12 7v5l3 2"],
 edit:["m15 4 5 5M4 20l5-1L21 7l-5-5L4 14v6Z"],
 settings:["m9 3-1 3-3 1-2 4 2 2v3l4 3h4l4-3v-3l2-2-2-4-3-1-1-3H9Z","M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"],
 share:["M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z","m9 10 6-4m-6 8 6 4"],
 external:["M14 3h7v7m0-7L10 14M10 4H3v17h17v-7"],
 logout:["M9 3H3v18h6m5-14 5 5-5 5m-7-5h12"],
 user:["M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-3a8 8 0 0 1 16 0v3"],
 check:["m5 12 4 4L19 6"],
 trash:["M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"],
 flag:["M5 22V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"],
 close:["m6 6 12 12M6 18 18 6"],
 shield:["m12 2 9 4v6c0 6-9 10-9 10S3 18 3 12V6l9-4Z","m8 12 3 3 5-6"],
 inbox:["M4 4h16l2 12v4H2v-4L4 4Zm-2 12h6l2 3h4l2-3h6"]
} as const;
export type WorkspaceIconName=keyof typeof paths;
export function WorkspaceIcon({name}:{name:WorkspaceIconName}){return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name].map(path=><path key={path} d={path}/>)}</svg>;}
