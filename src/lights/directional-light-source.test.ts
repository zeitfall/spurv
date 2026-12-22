import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DirectionalLightSource } from './directional-light-source.ts';

const INVALID_ILLUMINANCES = Object.freeze([-1, -Infinity, Infinity, NaN]);

describe('DirectionalLightSource', () => {
    describe('constructor()', () => {
        it('stores the given illuminance', () => {
            const source = new DirectionalLightSource(100000);

            assert.equal(source.illuminance, 100000);
        });

        it('accepts an illuminance of zero', () => {
            const source = new DirectionalLightSource(0);

            assert.equal(source.illuminance, 0);
        });

        it('throws for an illuminance that is negative or not finite', () => {
            for (const illuminance of INVALID_ILLUMINANCES) {
                assert.throws(() => new DirectionalLightSource(illuminance), {
                    name: 'RangeError',
                    message: /^DirectionalLightSource\.constructor: /,
                });
            }
        });
    });

    describe('illuminance', () => {
        it('throws on assignment', () => {
            const source = new DirectionalLightSource(100000);

            assert.throws(() => Object.assign(source, { illuminance: 500 }), TypeError);
        });
    });

    describe('setIlluminance()', () => {
        it('assigns the illuminance', () => {
            const source = new DirectionalLightSource(100000);

            source.setIlluminance(500);

            assert.equal(source.illuminance, 500);
        });

        it('accepts an illuminance of zero', () => {
            const source = new DirectionalLightSource(100000);

            source.setIlluminance(0);

            assert.equal(source.illuminance, 0);
        });

        it('returns this light source', () => {
            const source = new DirectionalLightSource(100000);

            assert.equal(source.setIlluminance(500), source);
        });

        it('throws for an illuminance that is negative or not finite', () => {
            const source = new DirectionalLightSource(100000);

            for (const illuminance of INVALID_ILLUMINANCES) {
                assert.throws(() => source.setIlluminance(illuminance), {
                    name: 'RangeError',
                    message: /^DirectionalLightSource\.setIlluminance: /,
                });
            }
        });

        it('keeps the previous illuminance when it throws', () => {
            const source = new DirectionalLightSource(100000);

            assert.throws(() => source.setIlluminance(-1), RangeError);

            assert.equal(source.illuminance, 100000);
        });
    });
});
