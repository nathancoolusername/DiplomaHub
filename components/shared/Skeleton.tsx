// Grey pulsing placeholders shaped like the page that's loading (the loading.tsx
// files). Server-safe.
import "@/components/design/desk.css";

/**
 * A grey pulsing line or block. `sheet`: a blank sheet of paper instead (for
 * card-sized blocks on the desk, where grey disappears into the grid).
 */
export function Bone({ className = "", sheet = false }: { className?: string; sheet?: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-bone={sheet ? "sheet" : "line"}
      className={`animate-pulse motion-reduce:animate-none rounded-xl ${
        sheet ? "bg-surface-container-lowest border border-outline-variant" : "bg-surface-container"
      } ${className}`}
    />
  );
}

/**
 * The outer wrapper: announces "Loading" to screen readers once. With `desk`,
 * the grid desk is already under the bones (Home, Hub, Practice, subjects), so
 * the background doesn't flash plain then grid when the page arrives.
 */
export function SkeletonPage({ className = "", desk = false, children }: { className?: string; desk?: boolean; children: React.ReactNode }) {
  const inner = (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
  return desk ? <div className="paper-desk min-h-[calc(100vh-4rem)]">{inner}</div> : inner;
}

/** A card outline with bones inside (cards keep their border so the layout reads straight away). */
export function CardBone({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  return <div className={`rounded-xl border border-outline-variant bg-surface-container-lowest p-lg flex flex-col gap-sm ${className}`}>{children}</div>;
}
