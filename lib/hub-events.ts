/** Window event: something outside the Hub page's own controls (a Bro card's
 *  Add or Apply, a redeemed code) changed the student's Hub items. The Hub,
 *  if it's on screen, re-reads them so they show straight away. */
export const HUB_ITEMS_CHANGED = "dh:hub-items-changed";

export function announceHubItemsChanged() {
  window.dispatchEvent(new Event(HUB_ITEMS_CHANGED));
}
