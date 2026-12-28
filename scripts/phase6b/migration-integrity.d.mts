export function migrationChecksums(name:string,approved:string):string[];
export function verifyMigrationBytes(name:string,bytes:Buffer,approved:string):string;
export function assertMigrationHistory(actual:{name:string;checksum:string}[],expected:{name:string;checksum:string}[]):void;
export function canonicalCatalog<T>(value:T):T;
export function canonicalCatalogSQL(expression:string):string;
