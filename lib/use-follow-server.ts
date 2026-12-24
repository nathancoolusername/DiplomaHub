import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";

/**
 * For a list the student edits on the page (kept in state) that can also change
 * elsewhere (Bro): when the page is re-read, what's new on the server is added
 * and what's gone from it is taken off. Everything else stays as it is here, so
 * a change still being saved is never thrown back, and something just deleted
 * here doesn't return.
 */
export function useFollowServer<T extends { id: string | number }>(fresh: T[], items: T[], setItems: Dispatch<SetStateAction<T[]>>, on = true) {
  const server = useRef(fresh);
  /** Every id that has been in the list here. */
  const known = useRef(new Set<T["id"]>());
  useEffect(() => {
    for (const i of items) known.current.add(i.id);
  }, [items]);
  useEffect(() => {
    const before = server.current;
    server.current = fresh;
    if (!on || before === fresh) return;
    const now = new Set(fresh.map((i) => i.id));
    const gone = new Set(before.filter((i) => !now.has(i.id)).map((i) => i.id));
    const added = fresh.filter((i) => !known.current.has(i.id));
    if (gone.size === 0 && added.length === 0) return;
    setItems((all) => [...all.filter((i) => !gone.has(i.id)), ...added.filter((a) => !all.some((i) => i.id === a.id))]);
  }, [fresh, on, setItems]);
}
