/** Active streams may run longer than two minutes; silent streams still time out. */
export function streamWatchdog(onTimeout: (reason: 'idle' | 'limit') => void, idleMs = 120_000, limitMs = 600_000) {
  let disposed = false;
  let idle: ReturnType<typeof setTimeout>;
  const expire = (reason: 'idle' | 'limit') => { if (!disposed) { dispose(); onTimeout(reason); } };
  const limit = setTimeout(() => expire('limit'), limitMs);
  function touch() {
    if (disposed) return;
    clearTimeout(idle);
    idle = setTimeout(() => expire('idle'), idleMs);
  }
  function dispose() { disposed = true; clearTimeout(idle); clearTimeout(limit); }
  touch();
  return { touch, dispose };
}
