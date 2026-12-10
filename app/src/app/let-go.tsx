import { PlaceScreen } from '@/home/PlaceScreen';

const LET_GO = { kind: 'letGo' } as const;

/** The way back (#133): everything let go, until search exists. */
export default function LetGo() {
  return <PlaceScreen place={LET_GO} />;
}
