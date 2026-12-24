import { announceBroChange } from "@/lib/bro-changes";
import { readStoredAppearance, storeAppearance } from "@/lib/appearance";
import type { BroCard } from "@/lib/bro/cards";
import { DESK_NOTE_REMOVED } from "@/lib/desk-notes";
import { announceHubItemsChanged } from "@/lib/hub-events";
import { switchTheme } from "../theme-transition";

/** A card was just carried out or undone: the page shows it straight away. */
export function showChange(card: BroCard, setTheme: (theme: string) => void) {
  if ("status" in card && (card.status === "added" || card.status === "applied" || card.status === "undone" || card.status === "done")) announceBroChange();
  if (card.type === "redeem") {
    // A redeemed code may have put a set in the Hub.
    if (card.status === "done") announceHubItemsChanged();
    return;
  }
  if (card.type === "hub" || card.type === "hub_changes") {
    if (card.status === "added" || card.status === "applied" || card.status === "undone") announceHubItemsChanged();
    return;
  }
  if (card.type === "notes") {
    if (card.status === "applied") for (const n of card.notes) window.dispatchEvent(new CustomEvent(DESK_NOTE_REMOVED, { detail: { id: n.id } }));
    return;
  }
  if (card.type !== "settings") return;
  const ops = card.status === "applied" ? card.ops : card.status === "undone" ? (card.undo ?? []) : [];
  for (const o of ops) if (o.op === "accent" || o.op === "backdrop") storeAppearance({ ...readStoredAppearance(), [o.op]: o.value });
  // With the same transition as the theme switcher.
  const theme = ops.find((o) => o.op === "theme");
  if (theme?.op === "theme") void switchTheme(setTheme, theme.value);
}
