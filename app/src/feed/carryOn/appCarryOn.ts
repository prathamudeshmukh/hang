import { appItems } from '@/home/appListSources';
import { errorMessage } from '@/home/openItem';
import type { CarryOnAnswer } from './carryOn';

const warn = (message: string) => console.warn(message);

const WRITES: Readonly<Record<CarryOnAnswer, (id: string) => void>> = {
  finished: appItems.finish,
  notYet: appItems.carryOn,
};

/** Writes an answer to *Finished? · Not yet* (#123); false when it couldn't be kept, so the question stays. */
export function answerCarryOn(id: string, answer: CarryOnAnswer): boolean {
  try {
    WRITES[answer](id);
    return true;
  } catch (error) {
    warn(`Could not keep the answer: ${errorMessage(error)}`);
    return false;
  }
}
