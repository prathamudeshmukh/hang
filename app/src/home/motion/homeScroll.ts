import { createContext } from 'react';

type Listener = () => void;

/** Home's page scroll as a signal (#114): only tiles waiting to be seen listen, so a still Home costs nothing. */
export interface ScrollSignal {
  readonly emit: () => void;
  readonly subscribe: (listener: Listener) => () => void;
}

export function createScrollSignal(): ScrollSignal {
  let listeners: ReadonlySet<Listener> = new Set();
  return {
    emit: () => listeners.forEach((listener) => listener()),
    subscribe: (listener) => {
      listeners = new Set([...listeners, listener]);
      return () => {
        listeners = new Set([...listeners].filter((each) => each !== listener));
      };
    },
  };
}

export const HomeScroll = createContext<ScrollSignal | null>(null);
