import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { Light } from './light.ts';
import { LightSource } from './light-source.ts';
import { AmbientLightSource } from './ambient-light-source.ts';
import { DirectionalLightSource } from './directional-light-source.ts';
import { PointLightSource } from './point-light-source.ts';
import { SpotLightSource } from './spot-light-source.ts';

class LightSourceA extends LightSource {}

function createLightSources() {
    return [
        new AmbientLightSource(1000),
        new DirectionalLightSource(100000),
        new PointLightSource(800),
        new SpotLightSource(800),
    ];
}

function createInvalidLightSources() {
    return [null, undefined, {}, new Color(1, 1, 1)];
}

describe('Light', () => {
    describe('constructor()', () => {
        it('stores the given light source', () => {
            const source = new PointLightSource(800);

            const light = new Light(source);

            assert.equal(light.source, source);
        });

        it('accepts each kind of light source', () => {
            for (const source of createLightSources()) {
                const light = new Light(source);

                assert.equal(light.source, source);
            }
        });

        it('accepts a light source that another light holds', () => {
            const lightA = new Light(new PointLightSource(800));

            const lightB = new Light(lightA.source);

            assert.equal(lightB.source, lightA.source);
        });

        it('throws for a value that is not a light source', () => {
            for (const source of createInvalidLightSources()) {
                // @ts-expect-error TS2345: The argument is deliberately not a light source.
                assert.throws(() => new Light(source), {
                    name: 'TypeError',
                    message: /^Light\.constructor: /,
                });
            }
        });

        it('throws for a light source whose class the library does not define', () => {
            assert.throws(() => new Light(new LightSourceA()), {
                name: 'TypeError',
                message: /^Light\.constructor: /,
            });
        });
    });

    describe('source', () => {
        it('throws on assignment', () => {
            const light = new Light(new PointLightSource(800));

            assert.throws(() => Object.assign(light, { source: new PointLightSource(400) }), TypeError);
        });
    });

    describe('setSource()', () => {
        it('replaces the light source', () => {
            const light = new Light(new PointLightSource(800));
            const source = new SpotLightSource(400);

            light.setSource(source);

            assert.equal(light.source, source);
        });

        it('returns this light', () => {
            const light = new Light(new PointLightSource(800));

            assert.equal(light.setSource(new SpotLightSource(400)), light);
        });

        it('throws for a value that is not a light source', () => {
            const light = new Light(new PointLightSource(800));

            for (const source of createInvalidLightSources()) {
                // @ts-expect-error TS2345: The argument is deliberately not a light source.
                assert.throws(() => light.setSource(source), {
                    name: 'TypeError',
                    message: /^Light\.setSource: /,
                });
            }
        });

        it('throws for a light source whose class the library does not define', () => {
            const light = new Light(new PointLightSource(800));

            assert.throws(() => light.setSource(new LightSourceA()), {
                name: 'TypeError',
                message: /^Light\.setSource: /,
            });
        });

        it('keeps the previous light source when it throws', () => {
            const source = new PointLightSource(800);
            const light = new Light(source);

            assert.throws(() => light.setSource(new LightSourceA()), TypeError);

            assert.equal(light.source, source);
        });
    });
});
