/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { createPicturesRepository } from './picturesRepository.ts';
import { itemPictures, thumbFiles } from './schema.ts';
import { createTestDeps } from './testing/testDb.ts';
import type { HangDb } from './types.ts';

describe('pictures repository (#64)', () => {
  let db: HangDb;
  beforeEach(() => {
    db = createTestDeps().db;
    [['p2', 'i1', 2], ['p1', 'i1', 1], ['q1', 'i2', 1]].forEach(([id, itemId, position]) =>
      db.insert(itemPictures).values({ id: String(id), itemId: String(itemId), position: Number(position) }).run());
    db.insert(thumbFiles).values({ itemId: 'p1', fileUri: 'file:///p1.webp' }).run();
  });

  it('gives each listed item its further pictures in posting order, with the files that are here', () => {
    const pictures = createPicturesRepository(db).further(['i1']);
    assert.deepEqual([...pictures.keys()], ['i1']);
    assert.deepEqual(pictures.get('i1')?.map(({ id, fileUri }) => [id, fileUri]), [['p1', 'file:///p1.webp'], ['p2', null]]);
  });

  it('has nothing for items without any', () => {
    assert.equal(createPicturesRepository(db).further(['i9']).size, 0);
  });
});
