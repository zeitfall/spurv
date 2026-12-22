import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SpotLightSource } from './spot-light-source.ts';
import { SpotLightHousing } from './spot-light-housing.ts';

import { assertClose } from '../testing/index.ts';

const INVALID_LUMINOUS_FLUXES = Object.freeze([-1, -Infinity, Infinity, NaN]);
const INVALID_RANGES = Object.freeze([0, -1, -Infinity, NaN]);
const INVALID_INNER_CONE_ANGLES = Object.freeze([-0.1, 4, -Infinity, Infinity, NaN]);
const INVALID_OUTER_CONE_ANGLES = Object.freeze([0, -1, 4, -Infinity, Infinity, NaN]);

describe('SpotLightSource', () => {
    describe('constructor()', () => {
        it('stores the given luminous flux', () => {
            const source = new SpotLightSource(800);

            assert.equal(source.luminousFlux, 800);
        });

        it('creates a light source with an infinite range, cone angles of 0 and pi / 4, and REFLECTOR', () => {
            const source = new SpotLightSource(800);

            assert.equal(source.range, Infinity);
            assert.equal(source.innerConeAngle, 0);
            assertClose(source.outerConeAngle, Math.PI / 4);
            assert.equal(source.housing, SpotLightHousing.REFLECTOR);
        });

        it('accepts a luminous flux of zero', () => {
            const source = new SpotLightSource(0);

            assert.equal(source.luminousFlux, 0);
        });

        it('throws for a luminous flux that is negative or not finite', () => {
            for (const luminousFlux of INVALID_LUMINOUS_FLUXES) {
                assert.throws(() => new SpotLightSource(luminousFlux), {
                    name: 'RangeError',
                    message: /^SpotLightSource\.constructor: /,
                });
            }
        });
    });

    describe('luminousFlux', () => {
        it('throws on assignment', () => {
            const source = new SpotLightSource(800);

            assert.throws(() => Object.assign(source, { luminousFlux: 400 }), TypeError);
        });
    });

    describe('luminousIntensity', () => {
        it('divides the luminous flux by the solid angle that the falloff weights for REFLECTOR', () => {
            const source = new SpotLightSource(1000).setInnerConeAngle(0.25).setOuterConeAngle(0.5);
            const solidAngle = 2 * Math.PI * ((1 - Math.cos(0.25)) + (Math.cos(0.25) - Math.cos(0.5)) / 3);

            assertClose(source.luminousIntensity, 1000 / solidAngle, 1e-9);
        });

        it('divides the luminous flux by the solid angle of the cone for equal cone angles', () => {
            const source = new SpotLightSource(1000).setInnerConeAngle(Math.PI / 4);

            assertClose(source.luminousIntensity, 1000 / (2 * Math.PI * (1 - Math.cos(Math.PI / 4))), 1e-9);
        });

        it('counts an inner cone angle greater than the outer cone angle as equal to it', () => {
            const source = new SpotLightSource(1000).setInnerConeAngle(1).setOuterConeAngle(0.5);

            assertClose(source.luminousIntensity, 1000 / (2 * Math.PI * (1 - Math.cos(0.5))), 1e-9);
        });

        it('equals the intensity of a point light for a cone over the whole sphere', () => {
            const source = new SpotLightSource(1000).setInnerConeAngle(Math.PI).setOuterConeAngle(Math.PI);

            assertClose(source.luminousIntensity, 1000 / (4 * Math.PI), 1e-9);
        });

        it('keeps its precision for a very narrow cone', () => {
            const source = new SpotLightSource(1000).setOuterConeAngle(1e-6);
            const expectedIntensity = 3000 / (Math.PI * 1e-12);

            assertClose(source.luminousIntensity, expectedIntensity, 1e-9 * expectedIntensity);
        });

        it('divides the luminous flux by 4 * pi for ABSORBER, whatever the cone', () => {
            const source = new SpotLightSource(1000)
                .setInnerConeAngle(0.25)
                .setOuterConeAngle(0.5)
                .setHousing(SpotLightHousing.ABSORBER);

            assertClose(source.luminousIntensity, 1000 / (4 * Math.PI), 1e-9);
        });

        it('throws on assignment', () => {
            const source = new SpotLightSource(800);

            assert.throws(() => Object.assign(source, { luminousIntensity: 100 }), TypeError);
        });
    });

    describe('range', () => {
        it('throws on assignment', () => {
            const source = new SpotLightSource(800);

            assert.throws(() => Object.assign(source, { range: 10 }), TypeError);
        });
    });

    describe('innerConeAngle', () => {
        it('throws on assignment', () => {
            const source = new SpotLightSource(800);

            assert.throws(() => Object.assign(source, { innerConeAngle: 0.25 }), TypeError);
        });
    });

    describe('outerConeAngle', () => {
        it('throws on assignment', () => {
            const source = new SpotLightSource(800);

            assert.throws(() => Object.assign(source, { outerConeAngle: 0.5 }), TypeError);
        });
    });

    describe('housing', () => {
        it('throws on assignment', () => {
            const source = new SpotLightSource(800);

            assert.throws(() => Object.assign(source, { housing: SpotLightHousing.ABSORBER }), TypeError);
        });
    });

    describe('setLuminousFlux()', () => {
        it('assigns the luminous flux', () => {
            const source = new SpotLightSource(800);

            source.setLuminousFlux(400);

            assert.equal(source.luminousFlux, 400);
        });

        it('accepts a luminous flux of zero', () => {
            const source = new SpotLightSource(800);

            source.setLuminousFlux(0);

            assert.equal(source.luminousFlux, 0);
        });

        it('returns this light source', () => {
            const source = new SpotLightSource(800);

            assert.equal(source.setLuminousFlux(400), source);
        });

        it('throws for a luminous flux that is negative or not finite', () => {
            const source = new SpotLightSource(800);

            for (const luminousFlux of INVALID_LUMINOUS_FLUXES) {
                assert.throws(() => source.setLuminousFlux(luminousFlux), {
                    name: 'RangeError',
                    message: /^SpotLightSource\.setLuminousFlux: /,
                });
            }
        });

        it('keeps the previous luminous flux when it throws', () => {
            const source = new SpotLightSource(800);

            assert.throws(() => source.setLuminousFlux(-1), RangeError);

            assert.equal(source.luminousFlux, 800);
        });
    });

    describe('setRange()', () => {
        it('assigns the range', () => {
            const source = new SpotLightSource(800);

            source.setRange(10);

            assert.equal(source.range, 10);
        });

        it('removes the range for positive infinity', () => {
            const source = new SpotLightSource(800);

            source.setRange(10);
            source.setRange(Infinity);

            assert.equal(source.range, Infinity);
        });

        it('returns this light source', () => {
            const source = new SpotLightSource(800);

            assert.equal(source.setRange(10), source);
        });

        it('throws for a range that is not positive', () => {
            const source = new SpotLightSource(800);

            for (const range of INVALID_RANGES) {
                assert.throws(() => source.setRange(range), {
                    name: 'RangeError',
                    message: /^SpotLightSource\.setRange: /,
                });
            }
        });

        it('keeps the previous range when it throws', () => {
            const source = new SpotLightSource(800);

            source.setRange(10);

            assert.throws(() => source.setRange(0), RangeError);

            assert.equal(source.range, 10);
        });
    });

    describe('setInnerConeAngle()', () => {
        it('assigns the inner cone angle', () => {
            const source = new SpotLightSource(800);

            source.setInnerConeAngle(0.25);

            assert.equal(source.innerConeAngle, 0.25);
        });

        it('accepts the angles zero and pi', () => {
            const source = new SpotLightSource(800);

            source.setInnerConeAngle(Math.PI);

            assert.equal(source.innerConeAngle, Math.PI);

            source.setInnerConeAngle(0);

            assert.equal(source.innerConeAngle, 0);
        });

        it('accepts an angle greater than the outer cone angle', () => {
            const source = new SpotLightSource(800);

            source.setOuterConeAngle(0.5);
            source.setInnerConeAngle(1);

            assert.equal(source.innerConeAngle, 1);
            assert.equal(source.outerConeAngle, 0.5);
        });

        it('returns this light source', () => {
            const source = new SpotLightSource(800);

            assert.equal(source.setInnerConeAngle(0.25), source);
        });

        it('throws for an angle that is not between zero and pi', () => {
            const source = new SpotLightSource(800);

            for (const innerConeAngle of INVALID_INNER_CONE_ANGLES) {
                assert.throws(() => source.setInnerConeAngle(innerConeAngle), {
                    name: 'RangeError',
                    message: /^SpotLightSource\.setInnerConeAngle: /,
                });
            }
        });

        it('keeps the previous inner cone angle when it throws', () => {
            const source = new SpotLightSource(800);

            source.setInnerConeAngle(0.25);

            assert.throws(() => source.setInnerConeAngle(-0.1), RangeError);

            assert.equal(source.innerConeAngle, 0.25);
        });
    });

    describe('setOuterConeAngle()', () => {
        it('assigns the outer cone angle', () => {
            const source = new SpotLightSource(800);

            source.setOuterConeAngle(0.5);

            assert.equal(source.outerConeAngle, 0.5);
        });

        it('accepts the angle pi', () => {
            const source = new SpotLightSource(800);

            source.setOuterConeAngle(Math.PI);

            assert.equal(source.outerConeAngle, Math.PI);
        });

        it('accepts an angle smaller than the inner cone angle', () => {
            const source = new SpotLightSource(800);

            source.setInnerConeAngle(0.5);
            source.setOuterConeAngle(0.25);

            assert.equal(source.innerConeAngle, 0.5);
            assert.equal(source.outerConeAngle, 0.25);
        });

        it('returns this light source', () => {
            const source = new SpotLightSource(800);

            assert.equal(source.setOuterConeAngle(0.5), source);
        });

        it('throws for an angle that is not greater than zero and at most pi', () => {
            const source = new SpotLightSource(800);

            for (const outerConeAngle of INVALID_OUTER_CONE_ANGLES) {
                assert.throws(() => source.setOuterConeAngle(outerConeAngle), {
                    name: 'RangeError',
                    message: /^SpotLightSource\.setOuterConeAngle: /,
                });
            }
        });

        it('keeps the previous outer cone angle when it throws', () => {
            const source = new SpotLightSource(800);

            source.setOuterConeAngle(0.5);

            assert.throws(() => source.setOuterConeAngle(0), RangeError);

            assert.equal(source.outerConeAngle, 0.5);
        });
    });

    describe('setHousing()', () => {
        it('assigns each housing', () => {
            const source = new SpotLightSource(800);

            for (const housing of [SpotLightHousing.ABSORBER, SpotLightHousing.REFLECTOR]) {
                source.setHousing(housing);

                assert.equal(source.housing, housing);
            }
        });

        it('returns this light source', () => {
            const source = new SpotLightSource(800);

            assert.equal(source.setHousing(SpotLightHousing.ABSORBER), source);
        });

        it('throws for a value that is not a spot light housing', () => {
            const source = new SpotLightSource(800);

            for (const housing of ['reflector', 'LENS', '', 0, null, undefined]) {
                // @ts-expect-error TS2345: The argument is deliberately not a spot light housing.
                assert.throws(() => source.setHousing(housing), {
                    name: 'RangeError',
                    message: /^SpotLightSource\.setHousing: /,
                });
            }
        });

        it('keeps the previous housing when it throws', () => {
            const source = new SpotLightSource(800);

            source.setHousing(SpotLightHousing.ABSORBER);

            // @ts-expect-error TS2345: The argument is deliberately not a spot light housing.
            assert.throws(() => source.setHousing('LENS'), RangeError);

            assert.equal(source.housing, SpotLightHousing.ABSORBER);
        });
    });
});
