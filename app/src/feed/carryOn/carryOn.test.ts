/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { asksFinished, carryOnStep, IDLE, noteLine, type CarryOnEvent, type CarryOnState } from './carryOn.ts';
import { CARRY_ON_COPY } from './carryOnCopy.ts';

const run = (events: readonly CarryOnEvent[], from: CarryOnState = IDLE) => events.reduce(carryOnStep, from);
const READ_AND_BACK: readonly CarryOnEvent[] = [{ kind: 'opened', id: 'a', asks: true }, { kind: 'left' }, { kind: 'returned', shownId: 'a' }];
const PAGE = { id: 'a', note: '9 min · aeon.co' };

describe('asksFinished', () => {
  it('asks about an unread item with a reading time or a duration', () => {
    assert.equal(asksFinished({ readingMin: 9, durationS: null, readAt: null }), true);
    assert.equal(asksFinished({ readingMin: null, durationS: 1440, readAt: null }), true);
  });

  it('never asks about an item with no length: a quote, a post, an image', () => {
    assert.equal(asksFinished({ readingMin: null, durationS: null, readAt: null }), false);
  });

  it('never asks again once the item is read', () => {
    assert.equal(asksFinished({ readingMin: 9, durationS: null, readAt: '2026-12-01T10:00:00.000Z' }), false);
  });
});

describe('carryOnStep', () => {
  it('asks when the app comes back on the page that was sent out', () => {
    assert.deepEqual(run(READ_AND_BACK), { kind: 'asking', id: 'a' });
  });

  it('does not ask for an opening that never asks', () => {
    assert.deepEqual(run([{ kind: 'opened', id: 'a', asks: false }, { kind: 'left' }, { kind: 'returned', shownId: 'a' }]), IDLE);
  });

  it('does not ask when the browser never opened: no trip away', () => {
    assert.deepEqual(run([{ kind: 'opened', id: 'a', asks: true }, { kind: 'returned', shownId: 'a' }]), IDLE);
  });

  it('does not ask when the browser failed to open, even after a later trip away', () => {
    assert.deepEqual(run([{ kind: 'opened', id: 'a', asks: true }, { kind: 'notOpened' }, { kind: 'left' }, { kind: 'returned', shownId: 'a' }]), IDLE);
  });

  it('takes one answer only: a second tap is ignored', () => {
    const answered = run([...READ_AND_BACK, { kind: 'answered', answer: 'finished' }]);
    assert.deepEqual(carryOnStep(answered, { kind: 'answered', answer: 'notYet' }), answered);
  });

  it('does not ask when the app comes back on another page', () => {
    assert.deepEqual(run([{ kind: 'opened', id: 'a', asks: true }, { kind: 'left' }, { kind: 'returned', shownId: 'b' }]), IDLE);
  });

  it('treats swiping away as silence, and never asks again for that opening', () => {
    const swipedBack = run([...READ_AND_BACK, { kind: 'shown', shownId: 'b' }, { kind: 'shown', shownId: 'a' }]);
    assert.deepEqual(swipedBack, IDLE);
  });

  it('keeps asking while the page stays on screen, through another trip away', () => {
    assert.deepEqual(run([...READ_AND_BACK, { kind: 'shown', shownId: 'a' }, { kind: 'left' }, { kind: 'returned', shownId: 'a' }]), { kind: 'asking', id: 'a' });
  });

  it('records the answer until the page leaves', () => {
    const answered = run([...READ_AND_BACK, { kind: 'answered', answer: 'notYet' }]);
    assert.deepEqual(answered, { kind: 'answered', id: 'a', answer: 'notYet' });
    assert.deepEqual(carryOnStep(answered, { kind: 'shown', shownId: 'b' }), IDLE);
  });

  it('ignores an answer when nothing is asked', () => {
    assert.deepEqual(run([{ kind: 'answered', answer: 'finished' }]), IDLE);
  });

  it('asks once more after a new Read, even before the last question was answered', () => {
    assert.deepEqual(run([...READ_AND_BACK, ...READ_AND_BACK]), { kind: 'asking', id: 'a' });
  });
});

describe('noteLine', () => {
  it('is the page note when nothing is asked of this page', () => {
    assert.deepEqual(noteLine({ kind: 'asking', id: 'b' }, PAGE), { kind: 'note', text: PAGE.note });
  });

  it('asks on the page that was sent out', () => {
    assert.deepEqual(noteLine({ kind: 'asking', id: 'a' }, PAGE), { kind: 'ask' });
  });

  it('says what the answer did', () => {
    assert.deepEqual(noteLine({ kind: 'answered', id: 'a', answer: 'notYet' }, PAGE), { kind: 'answered', text: CARRY_ON_COPY.carriedOn });
    assert.deepEqual(noteLine({ kind: 'answered', id: 'a', answer: 'finished' }, PAGE), { kind: 'answered', text: CARRY_ON_COPY.finishedNote });
  });
});
