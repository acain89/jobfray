import { runtime } from "@/lib/core/runtime";
import { readImage } from "@/lib/core/media";
import { cookieValue, COOKIE, CONFIRMATION,QUOTE_COOKIE, failure } from "@/lib/core/http";
export async function GET(request: Request, { params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    try {
        const app = await runtime(), image = await readImage(app.repo, (await params).id, cookieValue(request, COOKIE), cookieValue(request, CONFIRMATION), new Date(),cookieValue(request,QUOTE_COOKIE));
        return new Response(new Uint8Array(image.storage && app.storage ? await app.storage.read(image.storage) : Buffer.from(image.bytes, "base64")), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
    }
    catch (error) {
        return failure(error);
    }
}
