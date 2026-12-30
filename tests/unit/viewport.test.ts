import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeAppViewportHeight, isEditableElement } from '../../src/app/viewport.ts';

describe('computeAppViewportHeight', () => {
  it('returns rounded innerHeight when visualViewport is absent or matches', () => {
    assert.equal(computeAppViewportHeight(816), 816);
    assert.equal(computeAppViewportHeight(815.6, null), 816);
    assert.equal(computeAppViewportHeight(816, { height: 816, scale: 1 }), 816);
    assert.equal(computeAppViewportHeight(816, { height: 840, scale: 1 }), 816);
  });

  it('adopts visualViewport.height for standalone chrome inset deltas up to 140px', () => {
    assert.equal(computeAppViewportHeight(872, { height: 816, scale: 1 }), 816);
    assert.equal(computeAppViewportHeight(872.4, { height: 815.6, scale: 1 }), 816);
    assert.equal(computeAppViewportHeight(956, { height: 816, scale: 1 }), 816);
    assert.equal(computeAppViewportHeight(872, { height: 816, scale: 1.01 }), 816);
  });

  it('ignores soft-keyboard shrinks larger than 140px', () => {
    assert.equal(computeAppViewportHeight(957, { height: 816, scale: 1 }), 957);
    assert.equal(computeAppViewportHeight(816, { height: 500, scale: 1 }), 816);
  });

  it('ignores visualViewport shrink when a text input is focused', () => {
    assert.equal(computeAppViewportHeight(872, { height: 816, scale: 1 }, true), 872);
    assert.equal(computeAppViewportHeight(816, { height: 740, scale: 1 }, true), 816);
  });

  it('ignores visualViewport height when pinch-zoomed', () => {
    assert.equal(computeAppViewportHeight(872, { height: 816, scale: 1.02 }), 872);
    assert.equal(computeAppViewportHeight(872, { height: 816, scale: 1.5 }), 872);
    assert.equal(computeAppViewportHeight(872, { height: 816, scale: 0.9 }), 872);
  });

  it('returns null for non-finite or non-positive innerHeight and ignores invalid visualViewport.height', () => {
    assert.equal(computeAppViewportHeight(0), null);
    assert.equal(computeAppViewportHeight(-816), null);
    assert.equal(computeAppViewportHeight(Number.NaN), null);
    assert.equal(computeAppViewportHeight(Number.POSITIVE_INFINITY), null);
    assert.equal(computeAppViewportHeight(Number.NEGATIVE_INFINITY), null);
    assert.equal(computeAppViewportHeight(816, { height: 0, scale: 1 }), 816);
    assert.equal(computeAppViewportHeight(816, { height: -10, scale: 1 }), 816);
    assert.equal(computeAppViewportHeight(816, { height: Number.NaN, scale: 1 }), 816);
  });
});

describe('isEditableElement', () => {
  it('returns true for form inputs and contentEditable elements', () => {
    assert.equal(isEditableElement(null), false);
    assert.equal(isEditableElement({ tagName: 'INPUT' } as Element), true);
    assert.equal(isEditableElement({ tagName: 'textarea' } as Element), true);
    assert.equal(isEditableElement({ tagName: 'SELECT' } as Element), true);
    assert.equal(
      isEditableElement({ tagName: 'DIV', isContentEditable: true } as unknown as Element),
      true,
    );
    assert.equal(
      isEditableElement({ tagName: 'BUTTON', isContentEditable: false } as unknown as Element),
      false,
    );
  });
});
