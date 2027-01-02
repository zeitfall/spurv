import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDevice } from '../gpu/index.ts';

import {
    Texture,
    TextureSampler,
    TextureColorSpace,
} from '../textures/index.ts';

import { NormalMaterial, StandardMaterial } from '../materials/index.ts';

import { RendererPreparePhaseTextureCache } from './renderer-prepare-phase-texture-cache.ts';
import { RendererPreparePhaseTextureSamplerCache } from './renderer-prepare-phase-texture-sampler-cache.ts';
import { RendererPreparePhaseMaterialBindGroupCache } from './renderer-prepare-phase-material-bind-group-cache.ts';

import type { RendererPreparePhaseTextureMipLevelGenerator } from './renderer-prepare-phase-texture-mip-level-generator.ts';

import { assertArrayClose, createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');

    const mipLevelGenerator = {
        generate: () => {},
    } as unknown as RendererPreparePhaseTextureMipLevelGenerator;

    const textureCache = new RendererPreparePhaseTextureCache(renderDevice, mipLevelGenerator);
    const textureSamplerCache = new RendererPreparePhaseTextureSamplerCache(renderDevice);

    const materialBindGroupCache = new RendererPreparePhaseMaterialBindGroupCache(
        renderDevice,
        textureCache,
        textureSamplerCache,
    );

    return { materialBindGroupCache, ...fakeDevice };
}

describe('RendererPreparePhaseMaterialBindGroupCache', () => {
    describe('getOrCreateBindGroupLayout()', () => {
        it('lays out only the parameters, visible to both stages, for a shader without textures', () => {
            const { materialBindGroupCache, bindGroupLayouts } = createSubject();

            const bindGroupLayout = materialBindGroupCache.getOrCreateBindGroupLayout(new StandardMaterial());

            assert.equal(bindGroupLayout, bindGroupLayouts[0]);
            assert.deepEqual(bindGroupLayouts[0].entries, [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' },
                },
            ]);
        });

        it('lays out four textures, each followed by its sampler, after the parameters', () => {
            const { materialBindGroupCache, bindGroupLayouts } = createSubject();
            const material = new StandardMaterial().setBaseColorTexture(new Texture());

            materialBindGroupCache.getOrCreateBindGroupLayout(material);

            const [parametersEntry, ...textureEntries] = bindGroupLayouts[0].entries;

            assert.deepEqual(parametersEntry, {
                binding: 0,
                visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                buffer: { type: 'uniform' },
            });
            assert.deepEqual(textureEntries.map((entry) => entry.binding), [1, 2, 3, 4, 5, 6, 7, 8]);

            for (const entry of textureEntries) {
                assert.equal(entry.visibility, GPUShaderStage.FRAGMENT);

                if (entry.binding % 2 === 1) {
                    assert.deepEqual(entry.texture, { sampleType: 'float', viewDimension: '2d' });
                }
                else {
                    assert.deepEqual(entry.sampler, { type: 'filtering' });
                }
            }
        });

        it('returns the same layout for materials whose shaders sample the same number of textures', () => {
            const { materialBindGroupCache, bindGroupLayouts } = createSubject();
            const texturedMaterialA = new StandardMaterial().setBaseColorTexture(new Texture());
            const texturedMaterialB = new StandardMaterial().setEmissionTexture(new Texture());

            const bindGroupLayoutA = materialBindGroupCache.getOrCreateBindGroupLayout(texturedMaterialA);
            const bindGroupLayoutB = materialBindGroupCache.getOrCreateBindGroupLayout(texturedMaterialB);
            const bindGroupLayoutC = materialBindGroupCache.getOrCreateBindGroupLayout(new StandardMaterial());

            assert.equal(bindGroupLayoutB, bindGroupLayoutA);
            assert.notEqual(bindGroupLayoutC, bindGroupLayoutA);
            assert.equal(bindGroupLayouts.length, 2);
        });

        it('returns null and creates no layout for a material without parameters', () => {
            const { materialBindGroupCache, bindGroupLayouts } = createSubject();

            const bindGroupLayout = materialBindGroupCache.getOrCreateBindGroupLayout(new NormalMaterial());

            assert.equal(bindGroupLayout, null);
            assert.equal(bindGroupLayouts.length, 0);
        });
    });

    describe('updateOrCreateBindGroup()', () => {
        it('writes the parameters into a uniform buffer of the size that the shader states', () => {
            const { materialBindGroupCache, buffers, bufferWrites, bindGroupLayouts, bindGroups } = createSubject();
            const material = new StandardMaterial().setMetallic(0.4).setRoughness(0.6).setReflectance(0.8);

            material.baseColor.set(0.1, 0.2, 0.3);

            const bindGroup = materialBindGroupCache.updateOrCreateBindGroup(material);

            assert.equal(bindGroup, bindGroups[0]);
            assert.equal(bindGroups[0].layout, bindGroupLayouts[0]);
            assert.equal(bindGroups[0].entries.length, 1);
            assert.equal(bindGroups[0].entries[0].binding, 0);
            assert.equal(bindGroups[0].entries[0].resource, buffers[0]);
            assert.equal(buffers[0].usage & GPUBufferUsage.UNIFORM, GPUBufferUsage.UNIFORM);
            assert.equal(buffers[0].size, 80);
            assert.equal(bufferWrites.length, 1);
            assertArrayClose(new Float32Array(buffers[0].contents), [
                0.1, 0.2, 0.3, 0.4,
                0.6, 0.8, 0, 0,
                1, 1, 1, 0,
                1, 0, 0, 1,
                0, 0, 0, 0,
            ], 1e-6);
        });

        it('binds the texture and the sampler of a material at their pair of bindings', () => {
            const { materialBindGroupCache, textures, samplers, bindGroups } = createSubject();
            const texture = new Texture(TextureColorSpace.LINEAR).setFromBytes(new Uint8Array(16), 2, 2);
            const textureSampler = new TextureSampler().setMaxAnisotropy(8);

            const material = new StandardMaterial()
                .setOcclusionTexture(texture)
                .setOcclusionTextureSampler(textureSampler);

            materialBindGroupCache.updateOrCreateBindGroup(material);

            const occlusionTexture = textures.find((fakeTexture) => fakeTexture.width === 2) ?? null;
            const occlusionSampler = samplers.find(({ descriptor }) => descriptor.maxAnisotropy === 8) ?? null;
            const { entries } = bindGroups[0];

            assert.ok(occlusionTexture);
            assert.ok(occlusionSampler);
            assert.deepEqual(entries.map((entry) => entry.binding), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
            assert.equal(entries[5].resource, occlusionTexture.view);
            assert.equal(entries[6].resource, occlusionSampler);
        });

        it('binds a white texture and a sampler with the default settings for each missing texture', () => {
            const { materialBindGroupCache, textures, bytesWrites, samplers, bindGroups } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(16), 2, 2);

            materialBindGroupCache.updateOrCreateBindGroup(new StandardMaterial().setBaseColorTexture(texture));

            const [whiteTexture] = textures.filter((fakeTexture) => fakeTexture.width === 1);
            const [whiteTextureWrite] = bytesWrites.filter((bytesWrite) => bytesWrite.texture === whiteTexture);
            const { entries } = bindGroups[0];

            assert.deepEqual([...(whiteTextureWrite.data as Uint8Array)], [255, 255, 255, 255]);
            assert.equal(samplers.length, 1);
            assert.equal(samplers[0].descriptor.addressModeU, 'repeat');
            assert.equal(samplers[0].descriptor.magFilter, 'linear');

            for (const binding of [3, 5, 7]) {
                assert.equal(entries[binding].resource, whiteTexture.view);
                assert.equal(entries[binding + 1].resource, samplers[0]);
            }
        });

        it('binds the white texture for a texture without pixels', () => {
            const { materialBindGroupCache, textures, bindGroups } = createSubject();

            materialBindGroupCache.updateOrCreateBindGroup(new StandardMaterial().setBaseColorTexture(new Texture()));

            assert.equal(textures.length, 1);
            assert.equal(bindGroups[0].entries[1].resource, textures[0].view);
        });

        it('returns the same bind group for an unchanged textured material', () => {
            const { materialBindGroupCache, bytesWrites, bindGroups } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(16), 2, 2);
            const material = new StandardMaterial().setBaseColorTexture(texture);

            const bindGroupA = materialBindGroupCache.updateOrCreateBindGroup(material);
            const bytesWriteCount = bytesWrites.length;
            const bindGroupB = materialBindGroupCache.updateOrCreateBindGroup(material);

            assert.equal(bindGroupB, bindGroupA);
            assert.equal(bindGroups.length, 1);
            assert.equal(bytesWrites.length, bytesWriteCount);
        });

        it('binds the image of a texture that receives its pixels after the first frame', () => {
            const { materialBindGroupCache, textures, bindGroups } = createSubject();
            const texture = new Texture();
            const material = new StandardMaterial().setBaseColorTexture(texture);

            materialBindGroupCache.updateOrCreateBindGroup(material);
            texture.setFromBytes(new Uint8Array(16), 2, 2);

            const bindGroup = materialBindGroupCache.updateOrCreateBindGroup(material);

            assert.equal(bindGroups.length, 2);
            assert.equal(bindGroup, bindGroups[1]);
            assert.equal(textures.length, 2);
            assert.equal(bindGroups[1].entries[1].resource, textures[1].view);
        });

        it('uploads new pixels of the same size and keeps the bind group', () => {
            const { materialBindGroupCache, bytesWrites, bindGroups } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(16), 2, 2);
            const material = new StandardMaterial().setBaseColorTexture(texture);

            materialBindGroupCache.updateOrCreateBindGroup(material);

            const bytesWriteCount = bytesWrites.length;

            texture.setFromBytes(new Uint8Array(16), 2, 2);
            materialBindGroupCache.updateOrCreateBindGroup(material);

            assert.equal(bytesWrites.length, bytesWriteCount + 1);
            assert.equal(bindGroups.length, 1);
        });

        it('creates the bind group again when new pixels of another size replace the GPU texture', () => {
            const { materialBindGroupCache, textures, bindGroups } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(16), 2, 2);
            const material = new StandardMaterial().setBaseColorTexture(texture);

            materialBindGroupCache.updateOrCreateBindGroup(material);
            texture.setFromBytes(new Uint8Array(64), 4, 4);
            materialBindGroupCache.updateOrCreateBindGroup(material);

            assert.equal(bindGroups.length, 2);
            assert.equal(bindGroups[1].entries[1].resource, textures[2].view);
        });

        it('creates the bind group again when a texture moves to another property of the material', () => {
            const { materialBindGroupCache, textures, bindGroups } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(16), 2, 2);
            const material = new StandardMaterial().setBaseColorTexture(texture);

            materialBindGroupCache.updateOrCreateBindGroup(material);
            material.setBaseColorTexture(null).setEmissionTexture(texture);
            materialBindGroupCache.updateOrCreateBindGroup(material);

            const [whiteTexture, emissionTexture] = textures;

            assert.equal(bindGroups.length, 2);
            assert.equal(bindGroups[1].entries[1].resource, whiteTexture.view);
            assert.equal(bindGroups[1].entries[7].resource, emissionTexture.view);
        });

        it('creates the bind group again when a setting of a texture sampler changes', () => {
            const { materialBindGroupCache, samplers, bindGroups } = createSubject();
            const textureSampler = new TextureSampler().setMaxAnisotropy(8);

            const material = new StandardMaterial()
                .setBaseColorTexture(new Texture())
                .setBaseColorTextureSampler(textureSampler);

            materialBindGroupCache.updateOrCreateBindGroup(material);
            textureSampler.setMaxAnisotropy(16);
            materialBindGroupCache.updateOrCreateBindGroup(material);

            const changedSampler = samplers.find(({ descriptor }) => descriptor.maxAnisotropy === 16) ?? null;

            assert.ok(changedSampler);
            assert.equal(bindGroups.length, 2);
            assert.equal(bindGroups[1].entries[2].resource, changedSampler);
        });

        it('creates a bind group with the layout of the shader when a material gains and loses its textures', () => {
            const { materialBindGroupCache, bindGroups } = createSubject();
            const material = new StandardMaterial();

            materialBindGroupCache.updateOrCreateBindGroup(material);
            material.setBaseColorTexture(new Texture());
            materialBindGroupCache.updateOrCreateBindGroup(material);
            material.setBaseColorTexture(null);
            materialBindGroupCache.updateOrCreateBindGroup(material);

            assert.deepEqual(bindGroups.map((bindGroup) => bindGroup.entries.length), [1, 9, 1]);
            assert.equal(bindGroups[2].layout, bindGroups[0].layout);
        });

        it('binds a new texture after an exception of another texture interrupts a frame', () => {
            const { materialBindGroupCache, textures, bindGroups } = createSubject();
            const textureA = new Texture().setFromBytes(new Uint8Array(16), 2, 2);
            const textureB = new Texture().setFromBytes(new Uint8Array(64), 4, 4);
            const imageBitmap = { width: 8, height: 8 };
            const closedTexture = new Texture().setFromImageBitmap(imageBitmap as ImageBitmap);
            const material = new StandardMaterial().setBaseColorTexture(textureA);

            imageBitmap.width = 0;
            imageBitmap.height = 0;

            materialBindGroupCache.updateOrCreateBindGroup(material);
            material.setBaseColorTexture(textureB).setEmissionTexture(closedTexture);

            assert.throws(() => materialBindGroupCache.updateOrCreateBindGroup(material), { name: 'Error' });

            material.setEmissionTexture(null);

            const bindGroup = materialBindGroupCache.updateOrCreateBindGroup(material);
            const gpuTextureB = textures.find((fakeTexture) => fakeTexture.width === 4) ?? null;

            assert.ok(gpuTextureB);
            assert.equal(bindGroup, bindGroups[1]);
            assert.equal(bindGroups[1].entries[1].resource, gpuTextureB.view);
        });

        it('uploads a texture once for all materials that share it', () => {
            const { materialBindGroupCache, textures, bytesWrites } = createSubject();
            const texture = new Texture().setFromBytes(new Uint8Array(16), 2, 2);

            materialBindGroupCache.updateOrCreateBindGroup(new StandardMaterial().setBaseColorTexture(texture));
            materialBindGroupCache.updateOrCreateBindGroup(new StandardMaterial().setBaseColorTexture(texture));

            assert.equal(textures.length, 2);
            assert.equal(bytesWrites.filter((bytesWrite) => bytesWrite.texture === textures[1]).length, 1);
        });

        it('returns null and creates no buffer for a material without parameters', () => {
            const { materialBindGroupCache, buffers, bindGroups } = createSubject();

            const bindGroup = materialBindGroupCache.updateOrCreateBindGroup(new NormalMaterial());

            assert.equal(bindGroup, null);
            assert.equal(buffers.length, 0);
            assert.equal(bindGroups.length, 0);
        });

        it('returns the same bind group and writes nothing for an unchanged material', () => {
            const { materialBindGroupCache, bufferWrites, bindGroups } = createSubject();
            const material = new StandardMaterial();

            const bindGroupA = materialBindGroupCache.updateOrCreateBindGroup(material);
            const bindGroupB = materialBindGroupCache.updateOrCreateBindGroup(material);

            assert.equal(bindGroupB, bindGroupA);
            assert.equal(bindGroups.length, 1);
            assert.equal(bufferWrites.length, 1);
        });

        it('writes the parameters once when the base color changes in place and keeps the bind group', () => {
            const { materialBindGroupCache, buffers, bufferWrites } = createSubject();
            const material = new StandardMaterial();

            const bindGroupA = materialBindGroupCache.updateOrCreateBindGroup(material);

            material.baseColor.set(0.5, 0.25, 0);
            materialBindGroupCache.updateOrCreateBindGroup(material);

            const bindGroupB = materialBindGroupCache.updateOrCreateBindGroup(material);

            assert.equal(bindGroupB, bindGroupA);
            assert.equal(bufferWrites.length, 2);
            assert.deepEqual([...new Float32Array(buffers[0].contents, 0, 3)], [0.5, 0.25, 0]);
        });

        it('writes the parameters again when a method assigns a parameter', () => {
            const { materialBindGroupCache, buffers, bufferWrites } = createSubject();
            const material = new StandardMaterial();

            materialBindGroupCache.updateOrCreateBindGroup(material);
            material.setRoughness(0.25);
            materialBindGroupCache.updateOrCreateBindGroup(material);

            assert.equal(bufferWrites.length, 2);
            assert.equal(new Float32Array(buffers[0].contents)[4], 0.25);
        });

        it('creates a buffer and a bind group for each material', () => {
            const { materialBindGroupCache, buffers, bindGroups } = createSubject();

            const bindGroupA = materialBindGroupCache.updateOrCreateBindGroup(new StandardMaterial());
            const bindGroupB = materialBindGroupCache.updateOrCreateBindGroup(new StandardMaterial());

            assert.notEqual(bindGroupB, bindGroupA);
            assert.equal(buffers.length, 2);
            assert.equal(bindGroups[1].entries[0].resource, buffers[1]);
        });
    });
});
