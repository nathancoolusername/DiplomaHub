// Phones: keep the screen on during an oral, and pick up again after a call,
// a locked screen or another app took the sound away.

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

/** iPhones: sound even with the ring switch on silent. Without this a typed oral would have no voice. */
export function soundFor(kind: "talking" | "typing" | "over") {
  const session = (navigator as AudioSessionNavigator).audioSession;
  if (!session) return;
  try {
    session.type = kind === "talking" ? "play-and-record" : kind === "typing" ? "playback" : "auto";
  } catch {
    // An older Safari: it decides by itself.
  }
}

/** Watches one oral until the returned function is called. `onCut(true)`: the sound is off and needs a tap to come back. */
export function stayAwake(ctx: AudioContext, onCut: (cut: boolean) => void): () => void {
  let over = false;
  let lock: WakeLockSentinel | null = null;
  let timer = 0;

  const hold = async () => {
    if (over || document.visibilityState !== "visible" || (lock && !lock.released)) return;
    try {
      const got = await navigator.wakeLock?.request("screen");
      if (over) void got?.release();
      else lock = got ?? null;
    } catch {
      // Battery saver, or not supported: the phone's own timer applies.
    }
  };
  const check = () => {
    if (over || document.visibilityState !== "visible") return;
    clearTimeout(timer);
    if (ctx.state === "running") return onCut(false);
    // Often it comes back by itself; a phone that wants a tap gets the button.
    void ctx.resume().catch(() => {});
    timer = window.setTimeout(() => {
      if (!over) onCut(ctx.state !== "running");
    }, 600);
  };
  const back = () => {
    void hold();
    check();
  };

  void hold();
  document.addEventListener("visibilitychange", back);
  ctx.addEventListener("statechange", check);
  return () => {
    over = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", back);
    ctx.removeEventListener("statechange", check);
    void lock?.release().catch(() => {});
  };
}
