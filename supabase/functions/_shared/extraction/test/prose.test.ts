import { expect } from '@std/expect';
import { describe, it } from '@std/testing/bdd';
import { fromFirstProse, isProse } from '../prose.ts';

describe('isProse', () => {
  it('takes a sentence for prose', () => {
    expect(isProse('OpenMotion is a full-stack agentic video studio.')).toBe(true);
  });

  it('takes a short line that ends like a sentence for prose', () => {
    expect(isProse('It works.')).toBe(true);
  });

  it('takes a long line for prose even without an ending', () => {
    expect(isProse('Ask for something big and the agent will plan it out step by step for you')).toBe(true);
  });

  it('turns down a short line that does not end like a sentence', () => {
    expect(isProse('The open-source Claude Motion & CapCut alternative')).toBe(false);
  });

  it('turns down a short line that ends in a bracket', () => {
    expect(isProse('Qty:₹19,999 (incl. of all taxes)')).toBe(false);
  });

  it('turns down a list split by separators, however long', () => {
    expect(isProse('Install · Agents · Use cases & remakes · Why OpenMotion · Setup & architecture · Community.')).toBe(false);
  });

  it('turns down lists split by bars or bullets', () => {
    expect([isProse('Docs | Blog | Pricing | Careers'), isProse('Fast • Small • Free')]).toEqual([false, false]);
  });

  it('takes a sentence with a single middle dot for prose', () => {
    expect(isProse('Saved on Monday · and read the same night, all the way through to the end.')).toBe(true);
  });
});

describe('fromFirstProse', () => {
  it('drops the lines before the first sentence and keeps everything after it', () => {
    const lines = ['Looks Gallery', 'Showing 6 of 12 images', 'The bed is made from wood.', 'Care', 'Wipe it dry.'];
    expect(fromFirstProse(lines)).toEqual(['The bed is made from wood.', 'Care', 'Wipe it dry.']);
  });

  it('is empty when nothing is prose', () => {
    expect(fromFirstProse(['Install · Agents · Community', 'Looks Gallery'])).toEqual([]);
  });
});
