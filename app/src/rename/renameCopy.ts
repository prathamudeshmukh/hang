/** Rename's words (#101): the ⋯ choice, the sheet and what goes wrong. */
export const RENAME_COPY = {
  choice: 'Rename',
  choiceHint: 'how it shows on your wall',
  fieldLabel: 'Name',
  placeholder: 'Name it',
  /** The original, shown under the field so a cleared name says what it goes back to. */
  was: (original: string) => `was: ${original}`,
  clearHint: 'clear it to go back',
  close: 'Keep the name',
  failed: 'Couldn’t rename this',
  failedDetail: 'It still has its old name. Try again.',
} as const;
