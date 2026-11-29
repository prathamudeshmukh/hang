/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createScrollSignal } from './homeScroll.ts';

describe('createScrollSignal', () => {
  it('tells every listener when Home scrolls', () => {
    const signal = createScrollSignal();
    const heard: string[] = [];
    signal.subscribe(() => heard.push('a'));
    signal.subscribe(() => heard.push('b'));
    signal.emit();
    assert.deepEqual(heard, ['a', 'b']);
  });

  it('stops telling a listener once it unsubscribes', () => {
    const signal = createScrollSignal();
    let heard = 0;
    const stop = signal.subscribe(() => {
      heard += 1;
    });
    stop();
    signal.emit();
    assert.equal(heard, 0);
  });
});
