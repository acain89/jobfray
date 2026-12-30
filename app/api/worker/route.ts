import { workerMode } from "@/lib/core/worker-mode";
import { AppError } from "@/lib/core/validation";
import { authorizeWorker } from "@/lib/core/worker-auth";
import { runtime, requireSandbox } from "@/lib/core/runtime";
import { failure, response } from "@/lib/core/http";
import { nonfinancialWorker } from "@/lib/core/worker-transition";
import { financialWorker } from "@/lib/core/financial-worker";
export async function POST(request: Request) {
    try {
        authorizeWorker(request);
        const mode=workerMode(request.headers.get("x-jobfray-worker-mode"));
        const scheduled=request.headers.get("x-jobfray-scheduled-at");if(scheduled&&(!/^\d{13}$/.test(scheduled)||Math.abs(Date.now()-Number(scheduled))>300000))throw new AppError("Invalid scheduled timestamp",400);
        const app = await runtime();
        if (app.sandbox)
            requireSandbox(request);
        if (mode === "financial") {
            if (!app.paymentOperations) throw new Error("Financial provider is unavailable");
            const stamp = request.headers.get("x-jobfray-scheduled-at");
            return response({ ...await financialWorker(app.repo, app.paymentOperations, app.booking, app.notifications, process.env, new Date(), {
                source: stamp ? "cron" : "authenticated", scheduledAt: stamp && /^\d{13}$/.test(stamp) ? new Date(Number(stamp)).toISOString() : null, commit: process.env.RENDER_GIT_COMMIT ?? null,
            },process.env.JOBFRAY_RETENTION_MODE==="execute"?app.storage:undefined), commit: process.env.RENDER_GIT_COMMIT ?? null });
        }
        if (mode === "nonfinancial")
            return response({ ...await nonfinancialWorker(app.repo, app.notifications), commit: process.env.RENDER_GIT_COMMIT ?? null });
        const counts = await app.repo.transaction([], async tx => ({ pendingOperations: await tx.count("operations", { state: "PENDING" }), pendingRefunds: await tx.count("refunds", { state: "REQUIRED" }) }));
        return response({ mode: "read_only", authenticated: true, financialOperationsExecuted: false, mutationsExecuted: false, counts, commit: process.env.RENDER_GIT_COMMIT ?? null });
    }
    catch (error) {
        return failure(error);
    }
}
