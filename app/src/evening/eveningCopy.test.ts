/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clockWords, eveningLine, noteContent, type NoteSource } from './eveningCopy.ts';

const FIRE_AT = new Date(2026, 11, 11, 20, 30);

function aSource(overrides: Partial<NoteSource['card']> = {}, item: Partial<NoteSource['item']> = {}): NoteSource {
  return {
    card: { variant: 'article', title: 'The quiet death of the hyperlink', site: 'example.com', byline: null, ...overrides },
    item: { createdAt: new Date(2026, 11, 1).toISOString(), durationS: null, readingMin: 25, carryOn: false, ...item },
    slot: 'fits',
    fireAt: FIRE_AT,
  };
}

describe('noteContent', () => {
  it("is the item's title over Up next's reason for that night", () => {
    assert.deepEqual(noteContent(aSource()), { title: 'The quiet death of the hyperlink', body: 'fits tonight · 25 min' });
  });

  it('falls back to the site for an item without a title', () => {
    assert.equal(noteContent(aSource({ title: null })).title, 'example.com');
  });

  it("names a post by who wrote it", () => {
    assert.equal(noteContent(aSource({ variant: 'post', title: 'A long thread', byline: 'Ada Lovelace' })).title, 'Ada Lovelace');
  });
});

describe('clockWords', () => {
  it('reads the evening time the way the foot line says it', () => {
    assert.deepEqual([clockWords({ hour: 20, minute: 30 }), clockWords({ hour: 9, minute: 5 }), clockWords({ hour: 0, minute: 0 })], ['8:30 pm', '9:05 am', '12:00 am']);
  });
});

describe('eveningLine', () => {
  it('says the time while the note is on, and how to turn it off', () => {
    assert.deepEqual(eveningLine({ on: true, time: { hour: 20, minute: 30 } }), { lead: 'evening note at', time: '8:30 pm', action: 'turn off' });
  });

  it('says it is off, and how to turn it on', () => {
    assert.deepEqual(eveningLine({ on: false, time: { hour: 20, minute: 30 } }), { lead: 'evening note off', time: null, action: 'turn on' });
  });
});
