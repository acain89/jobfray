import {STATIC_CONTENT_SECURITY_POLICY} from "./lib/core/csp";
import type { NextConfig } from "next";
const nextConfig: NextConfig = {
    poweredByHeader: false,
    outputFileTracingIncludes:{"/api/media":["./scripts/logo-screening-child.cjs","./lib/core/logo-screening-engine.cjs","./node_modules/@tesseract.js-data/eng/4.0.0_best_int/*.gz","./node_modules/tesseract.js-core/*.wasm*"]},
    serverExternalPackages:["tesseract.js","@tesseract.js-data/eng","@zxing/library"],
    async headers() {
        return [
            // Only the transient quote bridge emits its own exact-destination, nonce CSP.
            {source:"/:path((?!api/quote-appointment/dispatch/?$).*)",headers:[{key:"Content-Security-Policy",value:STATIC_CONTENT_SECURITY_POLICY}]},
            {source:"/manifest.webmanifest",headers:[{key:"Cache-Control",value:"no-cache, max-age=0, must-revalidate"}]},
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
