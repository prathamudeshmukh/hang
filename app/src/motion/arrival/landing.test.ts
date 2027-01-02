import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DATE_MARK, landingFrame, SPLASH_SIZE } from './landing.ts';

describe('illustrated splash', () => {
  const date = { x: 26, y: 65, size: DATE_MARK };

  it('begins at the native centre with the full artwork', () => {
    const frame = landingFrame(0, 390, 810, date);
    assert.equal(Math.abs(frame.translateX), 0);
    assert.equal(Math.abs(frame.translateY), 0);
    assert.equal(frame.scale, 1);
    assert.equal(frame.artOpacity, 1);
  });

  it('lands as one plain mark at the measured date, including on compact screens', () => {
    for (const [width, height] of [[320, 640], [390, 810], [430, 940]]) {
      const last = landingFrame(1, width, height, date);
      assert.ok(Math.abs(width / 2 + last.translateX - date.x) < 0.001);
      assert.equal(height / 2 + last.translateY, date.y);
      assert.ok(Math.abs(last.scale * SPLASH_SIZE - date.size) < 0.001);
      assert.equal(last.artOpacity, 0);
      let previous = 1;
      for (let i = 0; i <= 100; i++) {
        const frame = landingFrame(i / 100, width, height, date);
        assert.ok(frame.scale <= previous);
        assert.ok(width / 2 + frame.translateX >= SPLASH_SIZE * frame.scale / 2);
        previous = frame.scale;
      }
    }
  });

  it('travels straight to the gallery on a signed-out launch', () => {
    const gallery = { x: 180, y: 151, size: 59 };
    assert.equal(landingFrame(0.5, 360, 800, gallery).translateX, 0);
    assert.equal(landingFrame(1, 360, 800, gallery).translateY, -249);
  });
});
