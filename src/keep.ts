// What the gallery was showing, kept while its tab is hidden. Deck unmounts a tab that is not in
// view, so state held only in React would start over each time the tab is shown again. Memory only:
// a fresh start (or a plugin reload, which makes a new copy of this module) begins anew.
import { useState } from "react";

export const kept = new Map<string, unknown>();

/** useState whose value outlives an unmount: a remount under the same key starts from it. */
export function useKept<T>(key: string, init: T) {
  const [v, set] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : init));
  kept.set(key, v);
  return [v, set] as const;
}
