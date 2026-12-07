"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};
/** false during the server render and first paint, true once running in the browser
 *  (use before reading anything persisted in localStorage, like the cart). */
export function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}
