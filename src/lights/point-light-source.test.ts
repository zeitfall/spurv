import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PointLightSource } from './point-light-source.ts';

import { assertClose } from '../testing/index.ts';

const INVALID_LUMINOUS_FLUXES = Object.freeze([-1, -Infinity, Infinity, NaN]);
const INVALID_RANGES = Object.freeze([0, -1, -Infinity, NaN]);

describe('PointLightSource', () => {
    describe('constructor()', () => {
        it('stores the given luminous flux', () => {
            const source = new PointLightSource(800);

            assert.equal(source.luminousFlux, 800);
        });

        it('creates a light source with an infinite range', () => {
            const source = new PointLightSource(800);

            assert.equal(source.range, Infinity);
        });

        it('accepts a luminous flux of zero', () => {
            const source = new PointLightSource(0);

            assert.equal(source.luminousFlux, 0);
        });

        it('throws for a luminous flux that is negative or not finite', () => {
            for (const luminousFlux of INVALID_LUMINOUS_FLUXES) {
                assert.throws(() => new PointLightSource(luminousFlux), {
                    name: 'RangeError',
                    message: /^PointLightSource\.constructor: /,
                });
            }
        });
    });

    describe('luminousFlux', () => {
        it('throws on assignment', () => {
            const source = new PointLightSource(800);

            assert.throws(() => Object.assign(source, { luminousFlux: 400 }), TypeError);
        });
    });

    describe('luminousIntensity', () => {
        it('divides the luminous flux by 4 * pi', () => {
            const source = new PointLightSource(1000);

            assertClose(source.luminousIntensity, 1000 / (4 * Math.PI), 1e-9);
        });

        it('throws on assignment', () => {
            const source = new PointLightSource(800);

            assert.throws(() => Object.assign(source, { luminousIntensity: 100 }), TypeError);
        });
    });

    describe('range', () => {
        it('throws on assignment', () => {
            const source = new PointLightSource(800);

            assert.throws(() => Object.assign(source, { range: 10 }), TypeError);
        });
    });

    describe('setLuminousFlux()', () => {
        it('assigns the luminous flux', () => {
            const source = new PointLightSource(800);

            source.setLuminousFlux(400);

            assert.equal(source.luminousFlux, 400);
        });

        it('accepts a luminous flux of zero', () => {
            const source = new PointLightSource(800);

            source.setLuminousFlux(0);

            assert.equal(source.luminousFlux, 0);
        });

        it('returns this light source', () => {
            const source = new PointLightSource(800);

            assert.equal(source.setLuminousFlux(400), source);
        });

        it('throws for a luminous flux that is negative or not finite', () => {
            const source = new PointLightSource(800);

            for (const luminousFlux of INVALID_LUMINOUS_FLUXES) {
                assert.throws(() => source.setLuminousFlux(luminousFlux), {
                    name: 'RangeError',
                    message: /^PointLightSource\.setLuminousFlux: /,
                });
            }
        });

        it('keeps the previous luminous flux when it throws', () => {
            const source = new PointLightSource(800);

            assert.throws(() => source.setLuminousFlux(-1), RangeError);

            assert.equal(source.luminousFlux, 800);
        });
    });

    describe('setRange()', () => {
        it('assigns the range', () => {
            const source = new PointLightSource(800);

            source.setRange(10);

            assert.equal(source.range, 10);
        });

        it('removes the range for positive infinity', () => {
            const source = new PointLightSource(800);

            source.setRange(10);
            source.setRange(Infinity);

            assert.equal(source.range, Infinity);
        });

        it('returns this light source', () => {
            const source = new PointLightSource(800);

            assert.equal(source.setRange(10), source);
        });

        it('throws for a range that is not positive', () => {
            const source = new PointLightSource(800);

            for (const range of INVALID_RANGES) {
                assert.throws(() => source.setRange(range), {
                    name: 'RangeError',
                    message: /^PointLightSource\.setRange: /,
                });
            }
        });

        it('keeps the previous range when it throws', () => {
            const source = new PointLightSource(800);

            source.setRange(10);

            assert.throws(() => source.setRange(0), RangeError);

            assert.equal(source.range, 10);
        });
    });
});
