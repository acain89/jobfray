import type { NextConfig } from "next";
const nextConfig: NextConfig = {
    poweredByHeader: false,
    async headers() {
        return [
            {
                source: "/jobfray-sw.js",
                headers: [
                    { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
                    { key: "Service-Worker-Allowed", value: "/" },
                ],
            },
            {
                source: "/:path*",
                headers: [
                    { key: "Content-Security-Policy", value: "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; frame-src https://challenges.cloudflare.com; form-action 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; script-src-attr 'none'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'" },
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    { key: "X-Frame-Options", value: "DENY" },
                    { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
                    {
                        key: "Permissions-Policy",
                        value: "camera=(), microphone=(), geolocation=(self)",
                    },
                    ...(process.env.JOBFRAY_PUBLIC_INDEXING_ENABLED==="1"?[]:[{key:"X-Robots-Tag",value:"noindex, nofollow"}]),
                ],
            },
        ];
    },
};
export default nextConfig;
