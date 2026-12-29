// Test-process-only operator configuration. Never imported by application runtime.
import {readFileSync,writeFileSync,watchFile,realpathSync} from "node:fs";
import {resolve,join,sep} from "node:path";
const root=realpathSync(process.cwd()),origin=new URL(process.env.JOBFRAY_PUBLIC_ORIGIN??"http://invalid.test");
if(!root.includes(sep+"artifacts"+sep))throw Error("Administrator fixture requires owned artifact storage");
if(process.env.JOBFRAY_SANDBOX!=="1"||process.env.JOBFRAY_LOCAL_TEST!=="1"||origin.hostname!=="127.0.0.1")throw Error("Administrator fixture requires isolated loopback sandbox");
const marker=JSON.parse(readFileSync(join(root,"fixture.json"),"utf8"));if(realpathSync(marker.root)!==root||typeof marker.nonce!=="string"||marker.nonce.length<10)throw Error("Invalid owned administrator fixture");
const file=resolve(root,"administrator-pins.json");
function update(){try{const v=JSON.parse(readFileSync(file,"utf8"));if(v.nonce!==marker.nonce||v.root!==root||!Array.isArray(v.ids)||v.ids.some(id=>typeof id!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(id)))throw Error("Invalid fixture pins");process.env.JOBFRAY_ADMIN_ACCOUNT_IDS=v.ids.join(",");writeFileSync(join(root,"administrator-pins-ack.json"),JSON.stringify(v));}catch(error){if(error.code!=="ENOENT")throw error;}}
process.env.JOBFRAY_ADMIN_ACCOUNT_IDS="";update();watchFile(file,{interval:25,persistent:false},update);
