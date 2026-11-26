// Alternate scheduler client. Importing this module never runs a worker.
import { pathToFileURL } from "node:url";
export function workerMode(env) {
    const mode = env.JOBFRAY_WORKER_MODE ?? "read_only";
    if (!["read_only", "nonfinancial", "financial"].includes(mode)) throw new Error("Invalid worker mode");
    if (mode !== "read_only" && ["JOBFRAY_PRODUCTION_PROVIDERS", "JOBFRAY_PROVIDER_OPERATIONS_ENABLED", "JOBFRAY_RELEASE_PROVIDERS_VERIFIED"].some(key => env[key] !== "1")) throw new Error("Provider worker transition is not authorized");
    if (mode === "financial" && ["JOBFRAY_DATABASE_ENABLED", "JOBFRAY_RELEASE_DB_VERIFIED"].some(key => env[key] !== "1")) throw new Error("Financial worker transition is not authorized");
    return mode;
}
export async function runProductionWorker(env, transport = fetch) {
    const mode = workerMode(env), origin = new URL(env.JOBFRAY_PUBLIC_ORIGIN ?? "");
    if (origin.protocol !== "https:" || origin.origin !== env.JOBFRAY_PUBLIC_ORIGIN || origin.hostname !== env.JOBFRAY_BASE_HOST || !env.JOBFRAY_WORKER_KEY || env.JOBFRAY_WORKER_KEY.length < 32) throw new Error("Invalid worker configuration");
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 600000);
    try {
        const response = await transport(new URL("/api/worker", origin), { method: "POST", headers: { Authorization: "Bearer " + env.JOBFRAY_WORKER_KEY, "x-jobfray-worker-mode": mode }, redirect: "error", signal: controller.signal });
        if (!response.ok) throw new Error("Worker request rejected");
        const result = await response.json();
        if (result.mode !== mode || mode === "financial" && result.executionAccepted !== true) throw new Error("Worker mode acceptance mismatch");
        return { status: response.status, mode };
    } finally { clearTimeout(timer); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    runProductionWorker(process.env)
        .then(result => console.log(JSON.stringify({ event: "jobfray.worker_result", ...result })))
        .catch(() => { console.error(JSON.stringify({ event: "jobfray.worker_failed" })); process.exitCode = 1; });
}
