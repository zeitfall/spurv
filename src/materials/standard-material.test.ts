import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color, Transform2D } from '../math/index.ts';

import { VertexAttributeName } from '../geometry/index.ts';

import {
    Texture,
    TextureSampler,
    TextureColorSpace,
} from '../textures/index.ts';

import { CAMERA_SHADER_CODE, INSTANCES_SHADER_CODE } from '../shaders/index.ts';

import { Material } from './material.ts';
import { StandardMaterial } from './standard-material.ts';
import { getMaterialDriver } from './material-drivers.ts';

import {
    assertClose,
    assertArrayClose,
    assertArrayIdentical,
} from '../testing/index.ts';

const INVALID_SHARES = Object.freeze([-0.1, 1.1, -Infinity, Infinity, NaN]);
const INVALID_INDICES_OF_REFRACTION = Object.freeze([0.9, 0, -1.5, -Infinity, Infinity, NaN]);
const INVALID_LUMINANCES = Object.freeze([-1, -Infinity, Infinity, NaN]);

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

        it('creates a material with a white emission color and an emission luminance of 0', () => {
            const material = new StandardMaterial();

            assert.deepEqual(material.emissionColor.writeToArray([]), [1, 1, 1]);
            assert.equal(material.emissionLuminance, 0);
        });

        it('creates a material without textures and samplers', () => {
            const material = new StandardMaterial();

            assert.equal(material.baseColorTexture, null);
            assert.equal(material.baseColorTextureSampler, null);
            assert.equal(material.metallicRoughnessTexture, null);
            assert.equal(material.metallicRoughnessTextureSampler, null);
            assert.equal(material.occlusionTexture, null);
            assert.equal(material.occlusionTextureSampler, null);
            assert.equal(material.emissionTexture, null);
            assert.equal(material.emissionTextureSampler, null);
        });

        it('gives each material a base color and an emission color of its own', () => {
            const materialA = new StandardMaterial();
            const materialB = new StandardMaterial();

            assert.notEqual(materialA.baseColor, materialB.baseColor);
            assert.notEqual(materialA.emissionColor, materialB.emissionColor);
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

    describe('emissionColor', () => {
        it('keeps a change made in place', () => {
            const material = new StandardMaterial();

            material.emissionColor.set(0.5, 0.25, 0);

            assert.deepEqual(material.emissionColor.writeToArray([]), [0.5, 0.25, 0]);
        });

        it('throws on assignment', () => {
            const material = new StandardMaterial();

            assert.throws(() => Object.assign(material, { emissionColor: new Color() }), TypeError);
        });
    });

    describe('uvTransform', () => {
        it('keeps a change made in place', () => {
            const material = new StandardMaterial();

            material.uvTransform.scale.set(2, 3);

            assert.deepEqual(material.uvTransform.scale.writeToArray([]), [2, 3]);
        });

        it('throws on assignment', () => {
            const material = new StandardMaterial();

            assert.throws(() => Object.assign(material, { uvTransform: new Transform2D() }), TypeError);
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

        it('states a size of 80 bytes for its parameters', () => {
            const { shader } = new StandardMaterial();

            assert.equal(shader.parametersByteSize, 80);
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

        it('is another shader, which also requires texture coordinates, for a material with any texture', () => {
            const untexturedShader = new StandardMaterial().shader;
            const texturedShader = new StandardMaterial().setBaseColorTexture(new Texture()).shader;
            const linearTexture = new Texture(TextureColorSpace.LINEAR);

            assert.notEqual(texturedShader, untexturedShader);
            assert.equal(new StandardMaterial().setMetallicRoughnessTexture(linearTexture).shader, texturedShader);
            assert.equal(new StandardMaterial().setOcclusionTexture(linearTexture).shader, texturedShader);
            assert.equal(new StandardMaterial().setEmissionTexture(new Texture()).shader, texturedShader);

            assert.deepEqual(texturedShader.requiredAttributeNames, [
                VertexAttributeName.POSITION,
                VertexAttributeName.NORMAL,
                VertexAttributeName.UV,
            ]);
        });

        it('is the untextured shader for a material with samplers and after the removal of the last texture', () => {
            const untexturedShader = new StandardMaterial().shader;
            const material = new StandardMaterial().setBaseColorTextureSampler(new TextureSampler());

            assert.equal(material.shader, untexturedShader);

            material.setBaseColorTexture(new Texture()).setEmissionTexture(new Texture());
            material.setBaseColorTexture(null);
            assert.notEqual(material.shader, untexturedShader);

            material.setEmissionTexture(null);
            assert.equal(material.shader, untexturedShader);
        });

        it('samples no textures without a texture and 4 textures with any number of textures', () => {
            const material = new StandardMaterial();

            assert.equal(material.shader.sampledTextureCount, 0);

            material.setBaseColorTexture(new Texture());
            assert.equal(material.shader.sampledTextureCount, 4);

            material.setEmissionTexture(new Texture());
            assert.equal(material.shader.sampledTextureCount, 4);
        });

        it('has parameters of the same size with and without a texture', () => {
            const untexturedShader = new StandardMaterial().shader;
            const texturedShader = new StandardMaterial().setBaseColorTexture(new Texture()).shader;

            assert.equal(texturedShader.parametersByteSize, untexturedShader.parametersByteSize);
        });
    });

    describe('setBaseColorTexture()', () => {
        it('assigns the texture and removes it for null', () => {
            const material = new StandardMaterial();
            const texture = new Texture();

            material.setBaseColorTexture(texture);
            assert.equal(material.baseColorTexture, texture);

            material.setBaseColorTexture(null);
            assert.equal(material.baseColorTexture, null);
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setBaseColorTexture(null), material);
        });

        it('keeps the sampler of the texture', () => {
            const sampler = new TextureSampler();
            const material = new StandardMaterial().setBaseColorTextureSampler(sampler);

            material.setBaseColorTexture(new Texture());
            assert.equal(material.baseColorTextureSampler, sampler);

            material.setBaseColorTexture(null);
            assert.equal(material.baseColorTextureSampler, sampler);
        });

        it('accepts a texture of each color space', () => {
            const material = new StandardMaterial();

            for (const colorSpace of Object.values(TextureColorSpace)) {
                const texture = new Texture(colorSpace);

                material.setBaseColorTexture(texture);

                assert.equal(material.baseColorTexture, texture);
            }
        });
    });

    describe('setBaseColorTextureSampler()', () => {
        it('assigns the sampler and removes it for null', () => {
            const material = new StandardMaterial();
            const sampler = new TextureSampler();

            material.setBaseColorTextureSampler(sampler);
            assert.equal(material.baseColorTextureSampler, sampler);

            material.setBaseColorTextureSampler(null);
            assert.equal(material.baseColorTextureSampler, null);
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setBaseColorTextureSampler(null), material);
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

    describe('setMetallicRoughnessTexture()', () => {
        it('assigns the texture and removes it for null', () => {
            const material = new StandardMaterial();
            const texture = new Texture(TextureColorSpace.LINEAR);

            material.setMetallicRoughnessTexture(texture);
            assert.equal(material.metallicRoughnessTexture, texture);

            material.setMetallicRoughnessTexture(null);
            assert.equal(material.metallicRoughnessTexture, null);
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setMetallicRoughnessTexture(null), material);
        });

        it('keeps the sampler of the texture', () => {
            const sampler = new TextureSampler();
            const material = new StandardMaterial().setMetallicRoughnessTextureSampler(sampler);

            material.setMetallicRoughnessTexture(new Texture(TextureColorSpace.LINEAR));
            assert.equal(material.metallicRoughnessTextureSampler, sampler);

            material.setMetallicRoughnessTexture(null);
            assert.equal(material.metallicRoughnessTextureSampler, sampler);
        });

        it('throws for a texture with the color space SRGB and keeps the previous texture', () => {
            const texture = new Texture(TextureColorSpace.LINEAR);
            const material = new StandardMaterial().setMetallicRoughnessTexture(texture);

            assert.throws(() => material.setMetallicRoughnessTexture(new Texture(TextureColorSpace.SRGB)), {
                name: 'RangeError',
                message: /^StandardMaterial\.setMetallicRoughnessTexture: /,
            });

            assert.equal(material.metallicRoughnessTexture, texture);
        });
    });

    describe('setMetallicRoughnessTextureSampler()', () => {
        it('assigns the sampler and removes it for null', () => {
            const material = new StandardMaterial();
            const sampler = new TextureSampler();

            material.setMetallicRoughnessTextureSampler(sampler);
            assert.equal(material.metallicRoughnessTextureSampler, sampler);

            material.setMetallicRoughnessTextureSampler(null);
            assert.equal(material.metallicRoughnessTextureSampler, null);
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setMetallicRoughnessTextureSampler(null), material);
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

    describe('setOcclusionTexture()', () => {
        it('assigns the texture and removes it for null', () => {
            const material = new StandardMaterial();
            const texture = new Texture(TextureColorSpace.LINEAR);

            material.setOcclusionTexture(texture);
            assert.equal(material.occlusionTexture, texture);

            material.setOcclusionTexture(null);
            assert.equal(material.occlusionTexture, null);
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setOcclusionTexture(null), material);
        });

        it('keeps the sampler of the texture', () => {
            const sampler = new TextureSampler();
            const material = new StandardMaterial().setOcclusionTextureSampler(sampler);

            material.setOcclusionTexture(new Texture(TextureColorSpace.LINEAR));
            assert.equal(material.occlusionTextureSampler, sampler);

            material.setOcclusionTexture(null);
            assert.equal(material.occlusionTextureSampler, sampler);
        });

        it('throws for a texture with the color space SRGB and keeps the previous texture', () => {
            const texture = new Texture(TextureColorSpace.LINEAR);
            const material = new StandardMaterial().setOcclusionTexture(texture);

            assert.throws(() => material.setOcclusionTexture(new Texture(TextureColorSpace.SRGB)), {
                name: 'RangeError',
                message: /^StandardMaterial\.setOcclusionTexture: /,
            });

            assert.equal(material.occlusionTexture, texture);
        });
    });

    describe('setOcclusionTextureSampler()', () => {
        it('assigns the sampler and removes it for null', () => {
            const material = new StandardMaterial();
            const sampler = new TextureSampler();

            material.setOcclusionTextureSampler(sampler);
            assert.equal(material.occlusionTextureSampler, sampler);

            material.setOcclusionTextureSampler(null);
            assert.equal(material.occlusionTextureSampler, null);
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setOcclusionTextureSampler(null), material);
        });
    });

    describe('setEmissionLuminance()', () => {
        it('assigns the luminance, zero included', () => {
            const material = new StandardMaterial();

            for (const luminance of [1000, 0.25, 0]) {
                material.setEmissionLuminance(luminance);

                assert.equal(material.emissionLuminance, luminance);
            }
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setEmissionLuminance(1), material);
        });

        it('throws for a value that is negative or not finite and keeps the previous value', () => {
            const material = new StandardMaterial().setEmissionLuminance(0.25);

            for (const luminance of INVALID_LUMINANCES) {
                assert.throws(() => material.setEmissionLuminance(luminance), {
                    name: 'RangeError',
                    message: /^StandardMaterial\.setEmissionLuminance: /,
                });
            }

            assert.equal(material.emissionLuminance, 0.25);
        });
    });

    describe('setEmissionTexture()', () => {
        it('assigns the texture and removes it for null', () => {
            const material = new StandardMaterial();
            const texture = new Texture();

            material.setEmissionTexture(texture);
            assert.equal(material.emissionTexture, texture);

            material.setEmissionTexture(null);
            assert.equal(material.emissionTexture, null);
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setEmissionTexture(null), material);
        });

        it('keeps the sampler of the texture', () => {
            const sampler = new TextureSampler();
            const material = new StandardMaterial().setEmissionTextureSampler(sampler);

            material.setEmissionTexture(new Texture());
            assert.equal(material.emissionTextureSampler, sampler);

            material.setEmissionTexture(null);
            assert.equal(material.emissionTextureSampler, sampler);
        });

        it('accepts a texture of each color space', () => {
            const material = new StandardMaterial();

            for (const colorSpace of Object.values(TextureColorSpace)) {
                const texture = new Texture(colorSpace);

                material.setEmissionTexture(texture);

                assert.equal(material.emissionTexture, texture);
            }
        });
    });

    describe('setEmissionTextureSampler()', () => {
        it('assigns the sampler and removes it for null', () => {
            const material = new StandardMaterial();
            const sampler = new TextureSampler();

            material.setEmissionTextureSampler(sampler);
            assert.equal(material.emissionTextureSampler, sampler);

            material.setEmissionTextureSampler(null);
            assert.equal(material.emissionTextureSampler, null);
        });

        it('returns this material', () => {
            const material = new StandardMaterial();

            assert.equal(material.setEmissionTextureSampler(null), material);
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

        it('increases the version once for a change in place of the emission color', () => {
            const material = new StandardMaterial();
            const driver = getDriver(material);
            const version = driver.updateVersion();

            material.emissionColor.g = 0.5;

            assert.equal(driver.updateVersion(), version + 1);
            assert.equal(driver.updateVersion(), version + 1);
        });

        it('increases the version once for a change in place of the transform of the texture coordinates', () => {
            const material = new StandardMaterial();
            const driver = getDriver(material);
            const version = driver.updateVersion();

            material.uvTransform.scale.set(2, 3);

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

            material.setEmissionLuminance(1);
            assert.equal(driver.updateVersion(), version + 5);
        });

        it('writes the parameters in the order of the structure of the shader', () => {
            const material = new StandardMaterial().setMetallic(0.4).setRoughness(0.6).setReflectance(0.8);
            const array = new Float32Array(20);

            material.baseColor.set(0.1, 0.2, 0.3);
            material.emissionColor.set(0.7, 0.5, 0.9);
            material.setEmissionLuminance(100);
            getDriver(material).writeParametersToArray(array);

            assertArrayClose(array, [
                0.1, 0.2, 0.3, 0.4,
                0.6, 0.8, 0, 0,
                0.7, 0.5, 0.9, 100,
                1, 0, 0, 1,
                0, 0, 0, 0,
            ], 1e-6);
        });

        it('writes the columns of the transform of the texture coordinates after an update of the version', () => {
            const material = new StandardMaterial();
            const driver = getDriver(material);
            const array = new Float32Array(20);

            material.uvTransform.setRotation(Math.PI / 2);
            material.uvTransform.position.set(0.5, 0.25);
            material.uvTransform.scale.set(2, 3);
            driver.updateVersion();
            driver.writeParametersToArray(array);

            assertArrayClose(array.subarray(12, 18), [0, 2, -3, 0, 0.5, 0.25], 1e-6);
        });

        it('collects the textures in the order of the bindings of the shader', () => {
            const baseColorTexture = new Texture();
            const metallicRoughnessTexture = new Texture(TextureColorSpace.LINEAR);
            const occlusionTexture = new Texture(TextureColorSpace.LINEAR);
            const emissionTexture = new Texture();
            const array: Array<Texture | null> = [];

            const material = new StandardMaterial()
                .setBaseColorTexture(baseColorTexture)
                .setMetallicRoughnessTexture(metallicRoughnessTexture)
                .setOcclusionTexture(occlusionTexture)
                .setEmissionTexture(emissionTexture);

            assert.equal(getDriver(material).collectTexturesInto(array), array);
            assertArrayIdentical(array, [
                baseColorTexture,
                metallicRoughnessTexture,
                occlusionTexture,
                emissionTexture,
            ]);
        });

        it('collects the samplers in the order of their textures', () => {
            const baseColorTextureSampler = new TextureSampler();
            const metallicRoughnessTextureSampler = new TextureSampler();
            const occlusionTextureSampler = new TextureSampler();
            const emissionTextureSampler = new TextureSampler();
            const array: Array<TextureSampler | null> = [];

            const material = new StandardMaterial()
                .setBaseColorTextureSampler(baseColorTextureSampler)
                .setMetallicRoughnessTextureSampler(metallicRoughnessTextureSampler)
                .setOcclusionTextureSampler(occlusionTextureSampler)
                .setEmissionTextureSampler(emissionTextureSampler);

            assert.equal(getDriver(material).collectTextureSamplersInto(array), array);
            assertArrayIdentical(array, [
                baseColorTextureSampler,
                metallicRoughnessTextureSampler,
                occlusionTextureSampler,
                emissionTextureSampler,
            ]);
        });

        it('collects null for each missing texture and sampler in place of an earlier value', () => {
            const emissionTexture = new Texture();
            const emissionTextureSampler = new TextureSampler();
            const textures: Array<Texture | null> = [new Texture(), new Texture(), new Texture(), new Texture()];

            const samplers: Array<TextureSampler | null> = [
                new TextureSampler(),
                new TextureSampler(),
                new TextureSampler(),
                new TextureSampler(),
            ];

            const driver = getDriver(
                new StandardMaterial()
                    .setEmissionTexture(emissionTexture)
                    .setEmissionTextureSampler(emissionTextureSampler),
            );

            driver.collectTexturesInto(textures);
            driver.collectTextureSamplersInto(samplers);

            assertArrayIdentical(textures, [null, null, null, emissionTexture]);
            assertArrayIdentical(samplers, [null, null, null, emissionTextureSampler]);
        });
    });
});
