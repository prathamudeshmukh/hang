/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Rect } from '../../../hero/geometry.ts';
import { createPictureViewer, pictureAway } from './pictureViewer.ts';

const PLACE: Rect = { x: 0, y: 500, width: 200, height: 250 };

function setup(from: Rect | null = PLACE) {
  const viewer = createPictureViewer();
  const revealed: string[] = [];
  const strip = () => ({ reveal: (id: string) => void revealed.push(id), locate: () => Promise.resolve(null) });
  const board = (pictureId = 'p1') => viewer.open({ pageId: 'i1', pictureId, from, strip });
  const openFully = () => {
    board();
    viewer.launched();
    viewer.landed();
  };
  return { viewer, revealed, board, openFully, phase: () => viewer.state()?.phase ?? null };
}

describe('picture viewer (#64)', () => {
  it('boards, flies and lands', () => {
    const { viewer, board, phase } = setup();
    const seen: (string | null)[] = [];
    viewer.subscribe(() => seen.push(phase()));
    board();
    viewer.launched();
    viewer.landed();
    assert.deepEqual(seen, ['boarding', 'opening', 'open']);
  });

  it('keeps the first of two quick taps', () => {
    const { viewer, board } = setup();
    board('p1');
    board('p2');
    assert.equal(viewer.state()?.pictureId, 'p1');
  });

  it('turns to another picture, and has the strip follow', () => {
    const { viewer, revealed, openFully } = setup();
    openFully();
    viewer.turnTo('p2');
    viewer.turnTo('p2');
    assert.deepEqual([viewer.state()?.pictureId, revealed], ['p2', ['p2']]);
  });

  it('does not turn while it is closing', () => {
    const { viewer, openFully } = setup();
    openFully();
    viewer.close();
    viewer.turnTo('p2');
    assert.equal(viewer.state()?.pictureId, 'p1');
  });

  it('brings the count back on the next picture', () => {
    const { viewer, openFully } = setup();
    openFully();
    viewer.state()?.chrome.send('tap');
    viewer.turnTo('p2');
    assert.equal(viewer.state()?.chrome.state().chromeHidden, false);
  });
});

describe('back with the picture viewer (#64)', () => {
  it('is left to the feed when no viewer is open', () => {
    assert.equal(setup().viewer.takesBack(), false);
  });

  it('closes the viewer', () => {
    const { viewer, openFully, phase } = setup();
    openFully();
    assert.deepEqual([viewer.takesBack(), phase()], [true, 'closing']);
  });

  it('zooms out first', () => {
    const { viewer, openFully, phase } = setup();
    openFully();
    const { chrome } = viewer.state()!;
    chrome.onZoomOut(() => chrome.send('zoomedOut'));
    chrome.send('zoomedIn');
    assert.deepEqual([viewer.takesBack(), phase(), chrome.state().zoomed], [true, 'open', false]);
  });

  it('waits while the picture is in the air, both ways', () => {
    const { viewer, board, phase } = setup();
    board();
    viewer.launched();
    const out = [viewer.takesBack(), phase()];
    viewer.landed();
    viewer.close();
    assert.deepEqual([out, [viewer.takesBack(), phase()]], [[true, 'opening'], [true, 'closing']]);
  });

  it('is left to the feed again when the feed empties under an open viewer', () => {
    const { viewer, openFully } = setup();
    openFully();
    viewer.closed();
    assert.equal(viewer.takesBack(), false);
  });

  it('gives up at once on a picture that never got drawn', () => {
    const { viewer, board, phase } = setup();
    board();
    viewer.takesBack();
    assert.equal(phase(), null);
  });
});

describe('pictureAway', () => {
  it('names the picture the viewer has, on its own page only, once it has left the strip', () => {
    const { viewer, board } = setup();
    board();
    const boarding = pictureAway(viewer.state(), 'i1');
    viewer.launched();
    assert.deepEqual([boarding, pictureAway(viewer.state(), 'i1'), pictureAway(viewer.state(), 'i2')], [null, 'p1', null]);
  });

  it('leaves the picture in its strip when the viewer fades instead of flying', () => {
    const { viewer, openFully } = setup(null);
    openFully();
    assert.equal(pictureAway(viewer.state(), 'i1'), null);
  });
});
