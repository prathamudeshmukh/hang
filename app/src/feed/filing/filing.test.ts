/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SPACE } from '../../theme/tokens.ts';
import { filingAdvance, filingLift, filingOf, hungAnnouncement, sameFiling } from './filing.ts';

const COLLECTIONS = [
  { id: 'c1', name: 'Furniture' },
  { id: 'c2', name: 'Recipes' },
];
const namesOf = (filing: ReturnType<typeof filingOf>) => filing?.choices.map(({ name }) => name);

describe('filingOf (#91)', () => {
  it('offers every collection and nothing selected on an unsorted page, with no Inbox chip', () => {
    const filing = filingOf({ origin: null, placeId: null, collections: COLLECTIONS });
    assert.deepEqual([namesOf(filing), filing?.selected], [['Furniture', 'Recipes'], undefined]);
  });

  it('keeps the row on a page filed this visit, its place selected and the Inbox added to un-file it', () => {
    const filing = filingOf({ origin: null, placeId: 'c1', collections: COLLECTIONS });
    assert.deepEqual([namesOf(filing), filing?.selected], [['Furniture', 'Recipes', 'Inbox'], 'c1']);
  });

  it('shows the row on a page un-filed this visit', () => {
    const filing = filingOf({ origin: 'c2', placeId: null, collections: COLLECTIONS });
    assert.deepEqual(namesOf(filing), ['Furniture', 'Recipes']);
  });

  it('has no row for an item that was already sorted', () => {
    assert.equal(filingOf({ origin: 'c1', placeId: 'c1', collections: COLLECTIONS }), null);
  });

  it('has no row for a sorted item the feed has no origin for', () => {
    assert.equal(filingOf({ origin: undefined, placeId: 'c1', collections: COLLECTIONS }), null);
  });
});

describe('sameFiling', () => {
  const filed = filingOf({ origin: null, placeId: 'c1', collections: COLLECTIONS });

  it('is the same when the selection and the chips are', () => {
    assert.equal(sameFiling(filed, filingOf({ origin: null, placeId: 'c1', collections: COLLECTIONS })), true);
  });

  it('differs when a collection is added or renamed', () => {
    const renamed = filingOf({ origin: null, placeId: 'c1', collections: [{ id: 'c1', name: 'Chairs' }, COLLECTIONS[1]] });
    assert.equal(sameFiling(filed, renamed), false);
  });

  it('differs when the selection changes or the row goes', () => {
    assert.deepEqual([sameFiling(filed, filingOf({ origin: null, placeId: 'c2', collections: COLLECTIONS })), sameFiling(filed, null)], [false, false]);
  });
});

describe('filingAdvance', () => {
  it('moves on after filing into a collection', () => {
    assert.equal(filingAdvance({ from: null, to: 'c1', screenReader: false }), 'advance');
  });

  it('moves on after a re-file, too', () => {
    assert.equal(filingAdvance({ from: 'c1', to: 'c2', screenReader: false }), 'advance');
  });

  it('stays after un-filing to the Inbox', () => {
    assert.equal(filingAdvance({ from: 'c1', to: null, screenReader: false }), 'stay');
  });

  it('stays with TalkBack on', () => {
    assert.equal(filingAdvance({ from: null, to: 'c1', screenReader: true }), 'stay');
  });

  it('does nothing when the item already hangs there', () => {
    assert.equal(filingAdvance({ from: 'c1', to: 'c1', screenReader: false }), 'none');
  });
});

describe('hungAnnouncement', () => {
  it('names the collection', () => {
    assert.equal(hungAnnouncement('Furniture'), 'Hung in Furniture');
  });

  it('says it is back in the Inbox', () => {
    assert.equal(hungAnnouncement(null), 'Back in the Inbox');
  });
});

describe('filingLift', () => {
  it('stays put with the keyboard down', () => {
    assert.equal(filingLift({ keyboard: 0, belowRow: 120, navBar: 48 }), 0);
  });

  it('lifts the row clear of the keyboard and the nav bar, a rhythm above them', () => {
    assert.equal(filingLift({ keyboard: 300, belowRow: 120, navBar: 48 }), 300 + 48 - 120 + SPACE.rhythm);
  });

  it('never pushes the row down when the keyboard is shorter than the room under it', () => {
    assert.equal(filingLift({ keyboard: 40, belowRow: 300, navBar: 0 }), 0);
  });
});
