import {pathToFileURL} from "node:url";

/** No grants or writes: the Render operator must independently verify the intended person. */
export async function inspectAdministrator(client,address,expectedDatabase,allowlisted){
 return client.$transaction(async tx=>{
  await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
  await tx.$executeRawUnsafe("SET LOCAL statement_timeout = '10000'");
  await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '2000'");
  const [identity]=await tx.$queryRawUnsafe("SELECT current_database() AS database, current_setting('transaction_read_only') AS readonly, COALESCE((SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()),false) AS tls");
  if(identity?.database!==expectedDatabase||identity.readonly!=="on"||identity.tls!==true)throw Error("IDENTITY_OR_TLS_CHECK_FAILED");
  const rows=await tx.$queryRawUnsafe('SELECT id, document->>\'verifiedAt\' AS verified, document->>\'deletedAt\' AS deleted FROM "JfAccount" WHERE email=$1 LIMIT 2',address);
  if(rows.length!==1||!rows[0].verified||rows[0].deleted)return [{check:"Fresh active verified identity",status:"FAIL",detail:"Complete registration and fresh email verification first."}];
  if(!allowlisted)return [{check:"Administrator email eligibility",status:"FAIL",detail:"Trusted operator must review the configured email allowlist."}];
  return [{check:"TLS, database and read-only transaction",status:"PASS",detail:"Verified; no grant performed."},{check:"Account ID for independent operator review",status:"REVIEW",detail:rows[0].id}];
 },{maxWait:10000,timeout:20000});
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 let client;
 try{
  let input="";for await(const chunk of process.stdin){input+=chunk;if(input.length>256)throw Error("INVALID_INPUT");}
  const address=input.trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address))throw Error("INVALID_INPUT");
  const url=new URL(process.env.DATABASE_URL??"");if(!["postgres:","postgresql:"].includes(url.protocol)||!url.pathname.slice(1))throw Error("INVALID_DATABASE_CONFIGURATION");
  // Explicit certificate verification; never fall back to accepting an invalid certificate.
  url.searchParams.set("sslmode","require");url.searchParams.set("sslaccept","strict");url.searchParams.set("connection_limit","1");url.searchParams.set("pool_timeout","10");url.searchParams.set("connect_timeout","10");
  const {PrismaClient}=await import("@prisma/client");client=new PrismaClient({datasources:{db:{url:url.toString()}}});
  const result=await inspectAdministrator(client,address,decodeURIComponent(url.pathname.slice(1)),(process.env.JOBFRAY_ADMIN_EMAILS??"").split(",").includes(address));console.table(result);if(result.some(row=>row.status==="FAIL"))process.exitCode=1;
 }catch{console.table([{check:"Administrator identity inspection",status:"FAIL",detail:"Check input, TLS trust, permissions and database availability. No grant or database write was performed."}]);process.exitCode=1;}
 finally{try{await client?.$disconnect();}catch{process.exitCode=1;console.error("Connection release failed; process exit closes the client.");}}
}
