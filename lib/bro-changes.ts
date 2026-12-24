/** Window event: Bro changed something of the student's (a note, a set, a result, the Hub…),
 *  or they carried it out or undid it on one of his cards. GlobalBro re-reads the page they're
 *  on, and with it drops the copies of other pages the browser kept, so nothing needs a reload. */
export const BRO_CHANGED = "dh:bro-changed";

export function announceBroChange() {
  window.dispatchEvent(new Event(BRO_CHANGED));
}
