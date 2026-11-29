/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { barShadeSize, edgeShades, sameShades, type EdgeLayout } from './edgeShades.ts';

/** A Home-like screen: a feature wall 900 tall, 24 of title room before anything reaches the status bar. */
const HOME: EdgeLayout = { clearUntil: 24, deepEnd: 900, viewport: { height: 800, top: 30, bottom: 48 } };
const INBOX: EdgeLayout = { ...HOME, deepEnd: 0 };

describe('edgeShades', () => {
  it('shows no top shade at rest', () => {
    assert.equal(edgeShades(0, HOME).top.shown, false);
  });

  it('shows no top shade while pulled down to refresh', () => {
    assert.equal(edgeShades(-60, HOME).top.shown, false);
  });

  it('shows the top shade once the screen has scrolled past its title room', () => {
    assert.equal(edgeShades(24, HOME).top.shown, true);
  });

  it('shades the top in the feature wall’s colour while the feature wall is under the status bar', () => {
    assert.equal(edgeShades(400, HOME).top.tone, 'wallDeep');
  });

  it('shades the top in the wall’s colour once the feature wall has passed the status bar', () => {
    assert.equal(edgeShades(870, HOME).top.tone, 'wall');
  });

  it('shades the bottom in the feature wall’s colour while the feature wall reaches the navigation bar', () => {
    assert.equal(edgeShades(0, HOME).bottom.tone, 'wallDeep');
  });

  it('shades the bottom in the wall’s colour once the feature wall ends above the navigation bar', () => {
    assert.equal(edgeShades(148, HOME).bottom.tone, 'wall');
  });

  it('uses the wall’s colour at both edges of a screen with no feature wall', () => {
    const shades = edgeShades(0, INBOX);

    assert.equal(shades.top.tone, 'wall');
    assert.equal(shades.bottom.tone, 'wall');
  });

  it('keeps the top shade hidden while a painted band is still under the status bar', () => {
    const band: EdgeLayout = { ...INBOX, clearUntil: 260 - 30 };

    assert.equal(edgeShades(200, band).top.shown, false);
  });
});

describe('sameShades', () => {
  it('is true for the same shades worked out twice', () => {
    assert.equal(sameShades(edgeShades(400, HOME), edgeShades(401, HOME)), true);
  });

  it('is false once a shade changes', () => {
    assert.equal(sameShades(edgeShades(0, HOME), edgeShades(400, HOME)), false);
  });
});

describe('barShadeSize', () => {
  it('covers the bar and a fade beyond it, holding across the bar', () => {
    const size = barShadeSize(48);

    assert.equal(size?.height, 72);
    assert.equal(size?.hold, 48 / 72);
  });

  it('draws nothing with no bar on that edge', () => {
    assert.equal(barShadeSize(0), null);
  });
});
