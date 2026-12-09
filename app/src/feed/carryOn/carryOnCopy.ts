/** Carry on's words (#123, SPEC §5): asked on the feed page after a Read/Watch. */
export const CARRY_ON_COPY = {
  finished: 'Finished?',
  notYet: 'Not yet',
  /** The note line once *Not yet* is said, the same words Up next's card uses. */
  carriedOn: 'carry on',
  /** The note line once *Finished?* is said; it can only be today. */
  finishedNote: 'read · today',
  /** TalkBack, once, when the question appears. */
  asked: 'Finished? Or not yet?',
} as const;
