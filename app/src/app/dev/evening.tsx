import { router } from 'expo-router';
import { useEffect } from 'react';
import { db } from '@/db/client';
import { DEV_TOOLS_ON } from '@/dev/devTools';
import { pinStillWarm } from '@/dev/upNextPin';
import { evening } from '@/evening/appEvening';

/**
 * `hang://dev/evening` (#124): pins the newest save as today's Still warm pick, as `dev/upnext` does, and shows its
 * evening note now, so the E2E run taps a note naming its own link.
 */
export default function DevEvening() {
  useEffect(() => {
    if (DEV_TOOLS_ON) void evening.showNow(pinStillWarm(db, new Date()) ?? undefined);
    // Back to the Home already in the stack, as `dev/upnext` does.
    router.dismissTo('/');
  }, []);
  return null;
}
