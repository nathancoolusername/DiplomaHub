// What people do on the way to joining Pro, counted for Admin → Pro sign-ups
// (pro_ref_events, migration 20270206120000). Anonymous: a kind, the link they
// came from, and which plan. Client-safe.

export const PRO_EVENTS = ["plans_view", "plan_click", "parent_click", "parent_open"] as const;
export type ProEvent = (typeof PRO_EVENTS)[number];

/** Counts one step from the browser. `once`: at most once per visit (a view, not a tap). Never throws. */
export function trackPro(kind: ProEvent, detail: string | null = null, once = false): void {
  if (once) {
    const key = `dp-ev-${kind}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // storage off: count it anyway
    }
  }
  // keepalive: the tap usually leaves the page.
  void fetch("/api/ref", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, detail }), keepalive: true }).catch(() => {});
}
