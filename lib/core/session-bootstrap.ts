import type {Repository} from "./repository";
import {session} from "./security";
import {AppError} from "./validation";
/** Invalid credentials are anonymous; persistence failures must remain recoverable server failures. */
export async function bootstrapIdentity(repo:Repository,token:string|undefined,now:Date){
 if(!token)return null;
 try{return await repo.transaction([],tx=>session(tx,token,now));}catch(error){if(error instanceof AppError&&error.status===401)return null;throw error;}
}
