/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { countInWords, dayKey, dayLine, emptyWallNote, fromNote, greetingFor, inboxPill, letGoLine, nextGreetingChange, roomLabel, savedMonthNote } from './homeCopy.ts';

const at = (hour: number, minute = 0) => new Date(2026, 10, 8, hour, minute);

describe('greetingFor', () => {
  it('says good morning from 05:00', () => {
    assert.equal(greetingFor(at(5)), 'Good morning');
  });

  it('says good afternoon from noon until 18:00', () => {
    assert.equal(greetingFor(at(12)), 'Good afternoon');
    assert.equal(greetingFor(at(17, 59)), 'Good afternoon');
  });

  it('says good evening from 18:00 through the night', () => {
    assert.equal(greetingFor(at(18)), 'Good evening');
    assert.equal(greetingFor(at(4, 59)), 'Good evening');
  });
});

describe('dayLine', () => {
  it('names the weekday, day and month', () => {
    assert.equal(dayLine(at(9)), 'Sunday, 8 November');
  });
});

describe('dayKey', () => {
  it('is the local calendar date, zero-padded', () => {
    assert.equal(dayKey(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
  });
});

describe('savedMonthNote', () => {
  const today = at(9);

  it('names the month for this year', () => {
    assert.equal(savedMonthNote(new Date(2026, 2, 14).toISOString(), today), 'from March');
  });

  it('adds the year for earlier years', () => {
    assert.equal(savedMonthNote(new Date(2025, 9, 1).toISOString(), today), 'from October 2025');
  });

  it('says nothing for an unreadable date', () => {
    assert.equal(savedMonthNote('not a date', today), null);
  });
});

describe('countInWords', () => {
  it('spells out zero to twelve', () => {
    assert.deepEqual([0, 4, 12].map(countInWords), ['none', 'four', 'twelve']);
  });

  it('uses digits above twelve', () => {
    assert.equal(countInWords(13), '13');
  });
});

describe('roomLabel (#117)', () => {
  it('says what a room\'s count counts', () => {
    assert.equal(roomLabel('AI', 8), 'AI, eight things');
    assert.equal(roomLabel('Fun', 1), 'Fun, one thing');
  });

  it('says an empty room has nothing yet', () => {
    assert.equal(roomLabel('Science', 0), 'Science, nothing yet');
  });
});

describe('inboxPill', () => {
  it('names the Inbox and counts in words up to twelve', () => {
    assert.equal(inboxPill(12).label, 'Inbox · twelve');
  });

  it('counts in digits above twelve', () => {
    assert.equal(inboxPill(37).label, 'Inbox · 37');
  });

  it('tells TalkBack where it goes and what waits there', () => {
    assert.equal(inboxPill(1).accessibilityLabel, 'Open the Inbox, one unsorted');
  });
});

describe('nextGreetingChange', () => {
  it('is noon in the morning, when it turns to afternoon', () => {
    assert.deepEqual(nextGreetingChange(new Date(2026, 10, 29, 9, 30)), new Date(2026, 10, 29, 12, 0));
  });

  it('is six in the afternoon, when it turns to evening', () => {
    assert.deepEqual(nextGreetingChange(new Date(2026, 10, 29, 12, 0)), new Date(2026, 10, 29, 18, 0));
  });

  it('is five the next morning in the evening', () => {
    assert.deepEqual(nextGreetingChange(new Date(2026, 10, 29, 22, 15)), new Date(2026, 10, 30, 5, 0));
  });

  it('is five the same morning in the small hours', () => {
    assert.deepEqual(nextGreetingChange(new Date(2026, 10, 30, 2, 0)), new Date(2026, 10, 30, 5, 0));
  });
});

describe('emptyWallNote (#91)', () => {
  it('says everything is hung in an empty Inbox', () => {
    assert.equal(emptyWallNote('inbox'), 'Everything’s hung.');
  });

  it('keeps the share how-to for an empty collection', () => {
    assert.equal(emptyWallNote('collection'), 'An empty wall. Share anything from another app to hang it here.');
  });
});

describe('the way back (#133)', () => {
  it('counts in words, and tells TalkBack where the line goes', () => {
    assert.deepEqual(letGoLine(4), { count: 'four', accessibilityLabel: 'Let go, four. Opens what you let go' });
  });

  it('says the Inbox when it had no room, or its room is gone: Bring back puts it there', () => {
    assert.deepEqual([fromNote('AI'), fromNote(null)], ['from AI', 'from the Inbox']);
  });
});
