import { router } from 'expo-router';
import { useEffect } from 'react';
import { db } from '@/db/client';
import { DEV_TOOLS_ON } from '@/dev/devTools';
import { pinStillWarm } from '@/dev/upNextPin';

/** `hang://dev/upnext` (#132): makes the newest save today's Still warm pick, so the E2E run acts on its own link. */
export default function DevUpNext() {
  useEffect(() => {
    if (DEV_TOOLS_ON) pinStillWarm(db, new Date());
    // Back to the Home already in the stack, as `dev/rediscover` does.
    router.dismissTo('/');
  }, []);
  return null;
}
