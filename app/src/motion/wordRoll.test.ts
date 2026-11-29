/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { wordRoll } from './wordRoll.ts';

describe('wordRoll', () => {
  it('keeps the words that stay and rolls only the one that changed', () => {
    assert.deepEqual(wordRoll('Good afternoon', 'Good evening'), { stays: 'Good ', from: 'afternoon', to: 'evening' });
  });

  it('keeps a count’s name and separator still', () => {
    assert.deepEqual(wordRoll('Inbox · two', 'Inbox · three'), { stays: 'Inbox · ', from: 'two', to: 'three' });
  });

  it('rolls a whole number, not the digits that differ', () => {
    assert.deepEqual(wordRoll('11', '12'), { stays: '', from: '11', to: '12' });
  });

  it('rolls everything after the first word that differs', () => {
    assert.deepEqual(wordRoll('one thing here', 'one other place'), { stays: 'one ', from: 'thing here', to: 'other place' });
  });

  it('has nothing to roll when the words are the same', () => {
    assert.equal(wordRoll('Inbox · two', 'Inbox · two'), null);
  });
});
