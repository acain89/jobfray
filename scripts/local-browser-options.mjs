// Verification-only: reuse an installed browser; never download one automatically.
import { existsSync } from "node:fs";
import { join } from "node:path";
export function localBrowserOptions() {
    const candidates=[
        ...(process.env.LOCALAPPDATA?[join(process.env.LOCALAPPDATA,"Google/Chrome/Application/chrome.exe")]:[]),
        "C:/Program Files/Google/Chrome/Application/chrome.exe",
        "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    ];
    const executablePath=candidates.find(p=>existsSync(p));
    if(!executablePath)throw Error("Local Chromium/Edge installation is required for browser acceptance; no download attempted");
    return {executablePath,headless:true};
}
