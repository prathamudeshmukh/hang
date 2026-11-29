/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PAPER_INK } from '../theme/tokens.ts';
import { bandStatusBar } from './bandStatusBar.ts';

describe('bandStatusBar', () => {
  it('takes light icons over a band inked light', () => {
    assert.equal(bandStatusBar({ ink: PAPER_INK.light, underBand: true }), 'light');
  });

  it('takes dark icons over a band inked dark', () => {
    assert.equal(bandStatusBar({ ink: PAPER_INK.dark, underBand: true }), 'dark');
  });

  it('follows the theme once the band has scrolled past', () => {
    assert.equal(bandStatusBar({ ink: PAPER_INK.light, underBand: false }), 'auto');
  });

  it('follows the theme with no band at all', () => {
    assert.equal(bandStatusBar({ ink: null, underBand: true }), 'auto');
  });
});
