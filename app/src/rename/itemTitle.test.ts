/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { displayTitle, originalTitle, USER_TITLE_MAX, userTitleFrom } from './itemTitle.ts';

const EXTRACTED = { userTitle: null, title: 'Amazon.in : Buy Sofa Online', sharedTitle: 'Sofa' };

describe('displayTitle (#101)', () => {
  it('shows the name the person gave it over the extracted title', () => {
    assert.equal(displayTitle({ ...EXTRACTED, userTitle: 'The green sofa' }), 'The green sofa');
  });

  it('falls back to the extracted title, then the shared one', () => {
    assert.deepEqual(
      [displayTitle(EXTRACTED), displayTitle({ ...EXTRACTED, title: null })],
      ['Amazon.in : Buy Sofa Online', 'Sofa'],
    );
  });

  it('is null when nothing names the item', () => {
    assert.equal(displayTitle({ userTitle: null, title: null, sharedTitle: null }), null);
  });
});

describe('originalTitle (#101)', () => {
  it('is what the item would show without a rename', () => {
    assert.equal(originalTitle({ ...EXTRACTED, userTitle: 'Mine' }), 'Amazon.in : Buy Sofa Online');
  });
});

describe('userTitleFrom: what a rename stores (#101)', () => {
  const original = 'Amazon.in : Buy Sofa Online';

  it('stores the trimmed name', () => {
    assert.equal(userTitleFrom('  The green sofa ', original), 'The green sofa');
  });

  it('goes back to the original when the field is blank or unchanged', () => {
    assert.deepEqual([userTitleFrom('   ', original), userTitleFrom(` ${original} `, original)], [null, null]);
  });

  it('caps a long name', () => {
    assert.equal(userTitleFrom('x'.repeat(USER_TITLE_MAX + 20), null)?.length, USER_TITLE_MAX);
  });
});
