import { requireNativeModule } from 'expo';

interface ShareSheetNativeModule {
  finish(openedAt: number): void;
}

/** Closes the ShareActivity that opened at `openedAt`, even with Hang in front of it (modules/share-sheet, #143). */
export function closeShareWindow(openedAt: number): void {
  requireNativeModule<ShareSheetNativeModule>('HangShareSheet').finish(openedAt);
}
