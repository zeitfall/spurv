import assert, { AssertionError } from 'node:assert/strict';
import { describe, it } from 'node:test';

import { assertArrayIdentical } from './assert-identical.ts';

class ElementA {
    #value: number;

    constructor(value: number) {
        this.#value = value;
    }

    get value() {
        return this.#value;
    }
}

describe('assertArrayIdentical()', () => {
    it('accepts arrays of the same elements in the same order', () => {
        const elementA = new ElementA(1);
        const elementB = new ElementA(2);

        assert.doesNotThrow(() => assertArrayIdentical([elementA, elementB], [elementA, elementB]));
    });

    it('accepts empty arrays', () => {
        assert.doesNotThrow(() => assertArrayIdentical([], []));
    });

    it('rejects arrays of different lengths', () => {
        const elementA = new ElementA(1);

        assert.throws(() => assertArrayIdentical([elementA], [elementA, elementA]), {
            name: 'AssertionError',
            message: 'assertArrayIdentical: expected length 2, received 1.',
        });
    });

    it('rejects an element that is another instance of the same class', () => {
        assert.throws(() => assertArrayIdentical([new ElementA(1)], [new ElementA(1)]), AssertionError);
    });

    it('rejects the same elements in another order and reports the index of the first difference', () => {
        const elementA = new ElementA(1);
        const elementB = new ElementA(2);
        const elementC = new ElementA(3);

        assert.throws(() => assertArrayIdentical([elementA, elementC, elementB], [elementA, elementB, elementC]), {
            name: 'AssertionError',
            message: 'assertArrayIdentical: expected element 1 to be the reference element, received another value.',
        });
    });
});
