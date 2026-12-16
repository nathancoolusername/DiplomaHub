import "@/components/design/desk.css";

/** The empty desk, so the site's menus don't flash before Welcome opens. */
export default function Loading() {
  return <div className="paper-desk fixed inset-0 z-[90]" aria-busy="true" aria-label="Loading" />;
}
