import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { VertexAttributeName } from '../geometry/index.ts';

import { CAMERA_SHADER_CODE, INSTANCES_SHADER_CODE } from '../shaders/index.ts';

import { Material } from './material.ts';
import { StandardMaterial } from './standard-material.ts';
import { getMaterialDriver } from './material-drivers.ts';

import { assertArrayClose, assertClose } from '../testing/index.ts';

const INVALID_SHARES = Object.freeze([-0.1, 1.1, -Infinity, Infinity, NaN]);
const INVALID_INDICES_OF_REFRACTION = Object.freeze([0.9, 0, -1.5, -Infinity, Infinity, NaN]);

function getDriver(material: StandardMaterial) {
    const materialDriver = getMaterialDriver(material);

    assert.ok(materialDriver);

    return materialDriver;
}

describe('StandardMaterial', () => {
    describe('constructor()', () => {
        it('creates an instance of Material', () => {
            assert.ok(new StandardMaterial() instanceof Material);
        });

        it('creates a white non-metal with a roughness of 0.5 and a reflectance of 0.04', () => {
            const material = new StandardMaterial();

            assert.deepEqual(material.baseColor.writeToArray([]), [1, 1, 1]);
            assert.equal(material.metallic, 0);
            assert.equal(material.roughness, 0.5);
            assert.equal(material.reflectance, 0.04);
        });

        it('gives each material a base color of its own', () => {
            const materialA = new StandardMaterial();
            const materialB = new StandardMaterial();

            assert.notEqual(materialA.baseColor, materialB.baseColor);
        });
    });

    describe('baseColor', () => {
        it('keeps a change made in place', () => {
            const material = new StandardMaterial();

            material.baseColor.set(0.5, 0.25, 0);

            assert.deepEqual(material.baseColor.writeToArray([]), [0.5, 0.25, 0]);
        });

        it('throws on assignment', () => {
            const material = new StandardMaterial();

            assert.throws(() => Object.assign(material, { baseColor: new Color() }), TypeError);
        });
    });

    describe('shader', () => {
        it('is the same object for every instance', () => {
            assert.equal(new StandardMaterial().shader, new StandardMaterial().shader);
        });

        it('is frozen together with the names of its required attributes', () => {
            const { shader } = new StandardMaterial();

            assert.ok(Object.isFrozen(shader));
            assert.ok(Object.isFrozen(shader.requiredAttributeNames));
        });

        it('requires the position and the normal, in this order', () => {
            const { shader } = new StandardMaterial();

            assert.deepEqual(shader.requiredAttributeNames, [
                VertexAttributeName.POSITION,
                VertexAttributeName.NORMAL,
            ]);
        });

        it('states a size of 32 bytes for its parameters', () => {
            const { shader } = new StandardMaterial();

            assert.equal(shader.parametersByteSize, 32);
        });

        it('requires lights', () => {
            const { shader } = new StandardMaterial();

            assert.equal(shader.requiresLights, true);
        });

        it('includes the shared code of the camera and of the instances', () => {
            const { shader } = new StandardMaterial();

            assert.ok(shader.code.includes(CAMERA_SHADER_CODE));
            assert.ok(shader.code.includes(INSTANCES_SHADER_CODE));
        });
    });

    describe('setMetallic()', () => {
        it('assigns the metallic value, the bounds included', () => {
            const material = new StandardMaterial();

            for (const metallic of [1, 0.25, 0]) {
                material.setMetallic(metallic);

                assert.equal(material.metallic, metallic);
            }
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setMetallic(1), material);
        });

        it('throws for a value outside [0, 1] and keeps the previous value', () => {
            const material = new StandardMaterial().setMetallic(0.25);

            for (const metallic of INVALID_SHARES) {
                assert.throws(() => material.setMetallic(metallic), {
                    name: 'RangeError',
                    message: /^StandardMaterial\.setMetallic: /,
                });
            }

            assert.equal(material.metallic, 0.25);
        });
    });

    describe('setRoughness()', () => {
        it('assigns the roughness, the bounds included', () => {
            const material = new StandardMaterial();

            for (const roughness of [1, 0.25, 0]) {
                material.setRoughness(roughness);

                assert.equal(material.roughness, roughness);
            }
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setRoughness(1), material);
        });

        it('throws for a value outside [0, 1] and keeps the previous value', () => {
            const material = new StandardMaterial().setRoughness(0.25);

            for (const roughness of INVALID_SHARES) {
                assert.throws(() => material.setRoughness(roughness), {
                    name: 'RangeError',
                    message: /^StandardMaterial\.setRoughness: /,
                });
            }

            assert.equal(material.roughness, 0.25);
        });
    });

    describe('setReflectance()', () => {
        it('assigns the reflectance, the bounds included', () => {
            const material = new StandardMaterial();

            for (const reflectance of [1, 0.25, 0]) {
                material.setReflectance(reflectance);

                assert.equal(material.reflectance, reflectance);
            }
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setReflectance(1), material);
        });

        it('throws for a value outside [0, 1] and keeps the previous value', () => {
            const material = new StandardMaterial().setReflectance(0.25);

            for (const reflectance of INVALID_SHARES) {
                assert.throws(() => material.setReflectance(reflectance), {
                    name: 'RangeError',
                    message: /^StandardMaterial\.setReflectance: /,
                });
            }

            assert.equal(material.reflectance, 0.25);
        });
    });

    describe('setReflectanceFromIOR()', () => {
        it('assigns the reflectance at normal incidence', () => {
            const material = new StandardMaterial();

            material.setReflectanceFromIOR(1.5);
            assertClose(material.reflectance, 0.04, 1e-12);

            material.setReflectanceFromIOR(3);
            assertClose(material.reflectance, 0.25, 1e-12);
        });

        it('assigns a reflectance of 0 for an index of refraction of 1', () => {
            const material = new StandardMaterial();

            material.setReflectanceFromIOR(1);

            assert.equal(material.reflectance, 0);
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setReflectanceFromIOR(1.5), material);
        });

        it('throws for a value that is less than 1 or not finite and keeps the previous reflectance', () => {
            const material = new StandardMaterial().setReflectance(0.25);

            for (const ior of INVALID_INDICES_OF_REFRACTION) {
                assert.throws(() => material.setReflectanceFromIOR(ior), {
                    name: 'RangeError',
                    message: /^StandardMaterial\.setReflectanceFromIOR: /,
                });
            }

            assert.equal(material.reflectance, 0.25);
        });
    });

    describe('driver', () => {
        it('keeps the version of an unchanged material', () => {
            const driver = getDriver(new StandardMaterial());

            const version = driver.updateVersion();

            assert.equal(driver.updateVersion(), version);
        });

        it('increases the version once for a change in place of the base color', () => {
            const material = new StandardMaterial();
            const driver = getDriver(material);
            const version = driver.updateVersion();

            material.baseColor.g = 0.5;

            assert.equal(driver.updateVersion(), version + 1);
            assert.equal(driver.updateVersion(), version + 1);
        });

        it('increases the version for each method that assigns a parameter', () => {
            const material = new StandardMaterial();
            const driver = getDriver(material);
            const version = driver.updateVersion();

            material.setMetallic(1);
            assert.equal(driver.updateVersion(), version + 1);

            material.setRoughness(1);
            assert.equal(driver.updateVersion(), version + 2);

            material.setReflectance(1);
            assert.equal(driver.updateVersion(), version + 3);

            material.setReflectanceFromIOR(1.5);
            assert.equal(driver.updateVersion(), version + 4);
        });

        it('writes the parameters in the order of the structure of the shader', () => {
            const material = new StandardMaterial().setMetallic(0.4).setRoughness(0.6).setReflectance(0.8);
            const array = new Float32Array(8);

            material.baseColor.set(0.1, 0.2, 0.3);
            getDriver(material).writeParametersToArray(array);

            assertArrayClose(array, [0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 0, 0], 1e-6);
        });
    });
});
