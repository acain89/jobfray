// No application source, environment files, credentials or databases enter this owned fixture.
import {mkdtempSync,copyFileSync,writeFileSync,readFileSync,rmSync,realpathSync} from "node:fs";
import {resolve,join} from "node:path";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";
const base=resolve("artifacts"),root=mkdtempSync(join(base,"assignment5-install-")),identity=realpathSync(root);
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(k.toUpperCase())));
const npm=join(process.execPath,"..","node_modules","npm","bin","npm-cli.js");
copyFileSync("package.json",join(root,"package.json"));copyFileSync("package-lock.json",join(root,"package-lock.json"));
writeFileSync(join(root,"empty.npmrc"),"");Object.assign(env,{NPM_CONFIG_USERCONFIG:join(root,"empty.npmrc"),NPM_CONFIG_REGISTRY:"https://registry.npmjs.org",NPM_CONFIG_AUDIT:"false",NPM_CONFIG_FUND:"false"});
const lock=readFileSync(join(root,"package-lock.json")),results=[];
try{
 for(const [name,command,args]of [["ci",process.execPath,[npm,"ci","--ignore-scripts","--no-audit","--no-fund","--registry=https://registry.npmjs.org"]],["tree",process.execPath,[npm,"ls","--all","--json"]],["next",process.execPath,["node_modules/next/dist/bin/next","--version"]],["typescript",process.execPath,["node_modules/typescript/bin/tsc","--version"]],["eslint",process.execPath,["node_modules/eslint/bin/eslint.js","--version"]]]){
  const r=spawnSync(command,args,{cwd:root,env,encoding:"utf8",timeout:300000,windowsHide:true,maxBuffer:8*1024*1024});writeFileSync(join(base,"assignment5-clean-install-"+name+".log"),(r.stdout??"")+(r.stderr??""));results.push({name,status:r.status,error:r.error?.message});assert.equal(r.status,0,"Isolated installation check failed: "+name);
 }
 assert.deepEqual(readFileSync(join(root,"package-lock.json")),lock);console.log(JSON.stringify({results,lockUnchanged:true,lifecycleScriptsExecuted:false}));
}finally{assert.equal(realpathSync(root),identity);assert.ok(root.startsWith(base+"\\")||root.startsWith(base+"/"));let fixtureRemoved=false;try{rmSync(root,{recursive:true,force:true,maxRetries:20,retryDelay:200});fixtureRemoved=true;}finally{writeFileSync(join(base,"assignment5-clean-install-results.json"),JSON.stringify({results,fixtureRemoved,ignoreScripts:true},null,2));}}
