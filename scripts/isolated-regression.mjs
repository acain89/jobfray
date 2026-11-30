// Run existing regression scripts in fresh local storage, never the owner's sandbox.
import {isolatedLocalServer} from "./isolated-local-server.mjs";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const name=process.argv[2];if(!["phase3-smoke","http-smoke","pwa-browser"].includes(name))throw Error("Choose an existing regression script");
const source=resolve("scripts",name+".mjs"),output=resolve("artifacts/eight",name);await mkdir(output,{recursive:true});const fixture=await isolatedLocalServer(output,"eight-"+name);process.chdir(fixture.root);await import(pathToFileURL(source).href);
