import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AmbientLightSource } from './ambient-light-source.ts';

const INVALID_LUMINANCES = Object.freeze([-1, -Infinity, Infinity, NaN]);

describe('AmbientLightSource', () => {
    describe('constructor()', () => {
        it('stores the given luminance', () => {
            const source = new AmbientLightSource(1000);

            assert.equal(source.luminance, 1000);
        });

        it('accepts a luminance of zero', () => {
            const source = new AmbientLightSource(0);

            assert.equal(source.luminance, 0);
        });

        it('throws for a luminance that is negative or not finite', () => {
            for (const luminance of INVALID_LUMINANCES) {
                assert.throws(() => new AmbientLightSource(luminance), {
                    name: 'RangeError',
                    message: /^AmbientLightSource\.constructor: /,
                });
            }
        });
    });

    describe('luminance', () => {
        it('throws on assignment', () => {
            const source = new AmbientLightSource(1000);

            assert.throws(() => Object.assign(source, { luminance: 50 }), TypeError);
        });
    });

    describe('setLuminance()', () => {
        it('assigns the luminance', () => {
            const source = new AmbientLightSource(1000);

            source.setLuminance(50);

            assert.equal(source.luminance, 50);
        });

        it('accepts a luminance of zero', () => {
            const source = new AmbientLightSource(1000);

            source.setLuminance(0);

            assert.equal(source.luminance, 0);
        });

        it('returns this light source', () => {
            const source = new AmbientLightSource(1000);

            assert.equal(source.setLuminance(50), source);
        });

        it('throws for a luminance that is negative or not finite', () => {
            const source = new AmbientLightSource(1000);

            for (const luminance of INVALID_LUMINANCES) {
                assert.throws(() => source.setLuminance(luminance), {
                    name: 'RangeError',
                    message: /^AmbientLightSource\.setLuminance: /,
                });
            }
        });

        it('keeps the previous luminance when it throws', () => {
            const source = new AmbientLightSource(1000);

            assert.throws(() => source.setLuminance(-1), RangeError);

            assert.equal(source.luminance, 1000);
        });
    });
});
