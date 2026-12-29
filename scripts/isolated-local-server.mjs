import {randomUUID} from "node:crypto";
// Fresh fixture storage for browser acceptance; never opens an existing sandbox or production database.
import {mkdtemp,copyFile,symlink,mkdir,realpath,writeFile} from "node:fs/promises";
import {join,sep} from "node:path";
export async function isolatedLocalServer(output,purpose){
 const repo=await realpath(process.cwd()),base=await realpath(output);if(!base.startsWith(repo+sep+"artifacts"+sep))throw Error("Fixture output must be inside workspace artifacts");
 const root=await mkdtemp(join(base,"server-"));await writeFile(join(root,"fixture.json"),JSON.stringify({purpose,syntheticOnly:true,root,nonce:randomUUID()}));
 for(const name of [".next","node_modules","public","app","lib","scripts"])await symlink(join(repo,name),join(root,name),"junction");
 for(const name of ["package.json","next.config.ts","tsconfig.json"])await copyFile(join(repo,name),join(root,name));
 await mkdir(join(root,"artifacts/final-refinement"),{recursive:true});return {root,memory:join(root,"artifacts/final-refinement/server-memory.json")};
}
