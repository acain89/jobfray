/** Small interface illustrations; existing JobFray logo assets remain unchanged. */
const paths = {
  spark: ["M12 3v4m0 10v4M3 12h4m10 0h4M5.6 5.6l2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8m-7.2 7.2-2.8 2.8", "m12 8 4 4-4 4-4-4 4-4Z"],
  window: ["M3 5h18v14H3V5Zm0 4h18M6 7h.01M9 7h.01", "m9 12-2 2 2 2m6-4 2 2-2 2"],
  growth: ["M4 20h16M6 16v-4m6 4V8m6 8V4", "m13 4 5-1 3 4"],
  pin: ["M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z", "M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"],
  clock: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z", "M12 7v5l3 2"],
  tag: ["m3 3 8 .1L21 13l-8 8L3 11V3Z", "M7 7h.01"],
  van: ["M3 6h11v11H3V6Zm11 4h4l3 4v3h-7", "M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm12 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z"],
  heart: ["M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"],
} as const;
export function MarketingIcon({ name }: { name: keyof typeof paths }) {
  return <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name].map(d => <path d={d} key={d} />)}</svg>;
}
