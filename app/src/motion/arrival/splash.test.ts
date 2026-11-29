/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { markSplashHidden, whenSplashHidden } from './splash.ts';

describe('whenSplashHidden', () => {
  it('waits for the splash to lift, then tells only those still waiting', () => {
    const heard: string[] = [];
    whenSplashHidden(() => heard.push('home'));
    const stop = whenSplashHidden(() => heard.push('gone'));
    stop();
    assert.deepEqual(heard, []);
    markSplashHidden();
    assert.deepEqual(heard, ['home']);
  });

  it('tells at once once the splash has lifted', () => {
    let heard = false;
    whenSplashHidden(() => {
      heard = true;
    });
    assert.equal(heard, true);
  });
});
