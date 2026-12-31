/** `action`, but only the first call runs it: for an exit that several paths can reach. */
export function once(action: () => void): () => void {
  let called = false;
  return () => {
    if (called) return;
    called = true;
    action();
  };
}
