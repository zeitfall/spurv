import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { LightSource } from './light-source.ts';

class LightSourceA extends LightSource {}

describe('LightSource', () => {
    describe('constructor()', () => {
        it('creates a white light source', () => {
            const source = new LightSourceA();

            assert.deepEqual(source.color.writeToArray([]), [1, 1, 1]);
        });

        it('gives each light source a color of its own', () => {
            const sourceA = new LightSourceA();
            const sourceB = new LightSourceA();

            assert.notEqual(sourceA.color, sourceB.color);
        });
    });

    describe('color', () => {
        it('returns the same color on every access', () => {
            const source = new LightSourceA();

            assert.equal(source.color, source.color);
        });

        it('keeps a change made in place', () => {
            const source = new LightSourceA();

            source.color.set(0.5, 0.25, 0);

            assert.deepEqual(source.color.writeToArray([]), [0.5, 0.25, 0]);
        });

        it('throws on assignment', () => {
            const source = new LightSourceA();

            assert.throws(() => Object.assign(source, { color: new Color() }), TypeError);
        });
    });
});
