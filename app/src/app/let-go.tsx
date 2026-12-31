import { PlaceScreen } from '@/home/PlaceScreen';

const LET_GO = { kind: 'letGo' } as const;

/** The way back (#133): everything let go. Search finds these too, but only by a word or a pill (#141). */
export default function LetGo() {
  return <PlaceScreen place={LET_GO} />;
}
