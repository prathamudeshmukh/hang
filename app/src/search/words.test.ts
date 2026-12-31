/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { joinsText, markWords, matchesWords, queryWords } from './words.ts';

const marked = (text: string, query: string) => markWords(text, queryWords(query)).filter(({ marked: on }) => on).map(({ text: part }) => part);

describe('queryWords', () => {
  it('splits on spaces and drops what holds no letter or number', () => {
    assert.deepEqual(queryWords('  green  sofa — " '), ['green', 'sofa']);
  });

  it('keeps an address as one word', () => {
    assert.deepEqual(queryWords('nytimes.com'), ['nytimes.com']);
  });

  it('gives nothing for a blank query', () => {
    assert.deepEqual(queryWords('   '), []);
  });
});

describe('joinsText', () => {
  it('lets a word into article text from three letters', () => {
    assert.deepEqual(['ar', 'art', 'a.t', '3d!'].map(joinsText), [false, true, false, false]);
  });
});

describe('markWords', () => {
  it('marks where a word starts, never its middle', () => {
    assert.deepEqual(marked('Sofas and a sofa bed, not ansofa', 'sofa'), ['Sofa', 'sofa']);
  });

  it('ignores case and accents both ways, keeping the text as written', () => {
    assert.deepEqual([marked('Café Zoë', 'cafe zoe'), marked('Cafe', 'café')], [['Café', 'Zoë'], ['Cafe']]);
  });

  it('keeps every part of the text in order', () => {
    assert.equal(markWords('The green sofa', queryWords('gre so')).map(({ text }) => text).join(''), 'The green sofa');
  });

  it('merges words that overlap', () => {
    assert.deepEqual(marked('sofas', 'sof sofa'), ['sofa']);
  });

  it('matches through punctuation, as the index does', () => {
    assert.deepEqual([marked('Don’t look', "don't"), marked('at www.nytimes.com now', 'nytimes.c')], [['Don’t'], ['nytimes.c']]);
  });
});

describe('matchesWords', () => {
  it('needs every word', () => {
    assert.deepEqual([matchesWords('Green sofa', ['gre', 'sofa']), matchesWords('Green sofa', ['green', 'lamp'])], [true, false]);
  });
});
