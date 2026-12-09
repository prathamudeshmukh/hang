import { createContext, useContext } from 'react';
import { IDLE, type CarryOnAnswer, type CarryOnState } from './carryOn';

/** The feed's one question (#123), shared with every page kind's note line. */
export interface CarryOnContextValue {
  readonly state: CarryOnState;
  readonly answer: (answer: CarryOnAnswer) => void;
}

const NOTHING_ASKED: CarryOnContextValue = { state: IDLE, answer: () => undefined };

const CarryOnContext = createContext<CarryOnContextValue>(NOTHING_ASKED);

export const CarryOnProvider = CarryOnContext.Provider;

export const useCarryOnContext = () => useContext(CarryOnContext);
