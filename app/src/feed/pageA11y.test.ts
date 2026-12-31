/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AccessibilityActionEvent } from 'react-native';
import { POST_ACTIONS, stepOf, viewsPictures } from './pageA11y.ts';

const chosen = (actionName: string) => ({ nativeEvent: { actionName } }) as AccessibilityActionEvent;

describe('a post page’s TalkBack actions (#64)', () => {
  it('offers its pictures after the next and previous item', () => {
    assert.deepEqual(POST_ACTIONS.map(({ label }) => label), ['Next', 'Previous', 'View pictures']);
  });

  it('tells opening the pictures from stepping to another item', () => {
    assert.deepEqual(POST_ACTIONS.map(({ name }) => [stepOf(chosen(name)), viewsPictures(chosen(name))]), [['next', false], ['previous', false], [null, true]]);
  });
});
