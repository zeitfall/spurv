import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDevice } from '../gpu/index.ts';

import {
    TextureSampler,
    TextureAddressMode,
    TextureFilterMode,
} from '../textures/index.ts';

import { RendererPreparePhaseTextureSamplerCache } from './renderer-prepare-phase-texture-sampler-cache.ts';

import { createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const samplerCache = new RendererPreparePhaseTextureSamplerCache(renderDevice);

    return { samplerCache, ...fakeDevice };
}

describe('RendererPreparePhaseTextureSamplerCache', () => {
    describe('getOrCreateSampler()', () => {
        it('creates a sampler with the settings of the texture sampler', () => {
            const { samplerCache, samplers } = createSubject();

            const textureSampler = new TextureSampler()
                .setAddressModeU(TextureAddressMode.CLAMP_TO_EDGE)
                .setAddressModeV(TextureAddressMode.MIRROR_REPEAT)
                .setMagFilter(TextureFilterMode.NEAREST);

            const sampler = samplerCache.getOrCreateSampler(textureSampler);

            assert.equal(samplers.length, 1);
            assert.equal(sampler, samplers[0]);
            assert.deepEqual(samplers[0].descriptor, {
                addressModeU: 'clamp-to-edge',
                addressModeV: 'mirror-repeat',
                magFilter: 'nearest',
                minFilter: 'linear',
                mipmapFilter: 'linear',
                maxAnisotropy: 1,
            });
        });

        it('passes the anisotropy of a texture sampler whose filters are all LINEAR', () => {
            const { samplerCache, samplers } = createSubject();

            samplerCache.getOrCreateSampler(new TextureSampler().setMaxAnisotropy(16));

            assert.equal(samplers[0].descriptor.maxAnisotropy, 16);
        });

        it('passes the anisotropy 1 when one of the filters is not LINEAR', () => {
            const { samplerCache, samplers } = createSubject();

            samplerCache.getOrCreateSampler(
                new TextureSampler().setMaxAnisotropy(16).setMagFilter(TextureFilterMode.NEAREST),
            );
            samplerCache.getOrCreateSampler(
                new TextureSampler().setMaxAnisotropy(16).setMinFilter(TextureFilterMode.NEAREST),
            );
            samplerCache.getOrCreateSampler(
                new TextureSampler().setMaxAnisotropy(16).setMipmapFilter(TextureFilterMode.NEAREST),
            );

            assert.deepEqual(samplers.map((sampler) => sampler.descriptor.maxAnisotropy), [1, 1, 1]);
        });

        it('returns the same sampler for texture samplers with equal settings', () => {
            const { samplerCache, samplers } = createSubject();
            const textureSamplerA = new TextureSampler();

            const textureSamplerB = new TextureSampler()
                .setMagFilter(TextureFilterMode.NEAREST)
                .setMagFilter(TextureFilterMode.LINEAR);

            const samplerA = samplerCache.getOrCreateSampler(textureSamplerA);
            const samplerB = samplerCache.getOrCreateSampler(textureSamplerB);

            assert.equal(samplerB, samplerA);
            assert.equal(samplers.length, 1);
        });

        it('returns the same sampler for texture samplers that differ only in an anisotropy without effect', () => {
            const { samplerCache, samplers } = createSubject();
            const textureSamplerA = new TextureSampler().setMinFilter(TextureFilterMode.NEAREST);
            const textureSamplerB = new TextureSampler().setMinFilter(TextureFilterMode.NEAREST).setMaxAnisotropy(16);

            const samplerA = samplerCache.getOrCreateSampler(textureSamplerA);
            const samplerB = samplerCache.getOrCreateSampler(textureSamplerB);

            assert.equal(samplerB, samplerA);
            assert.equal(samplers.length, 1);
        });

        it('returns a separate sampler for a difference in any setting', () => {
            const { samplerCache } = createSubject();

            const textureSamplers = [
                new TextureSampler(),
                new TextureSampler().setAddressModeU(TextureAddressMode.CLAMP_TO_EDGE),
                new TextureSampler().setAddressModeV(TextureAddressMode.CLAMP_TO_EDGE),
                new TextureSampler().setMagFilter(TextureFilterMode.NEAREST),
                new TextureSampler().setMinFilter(TextureFilterMode.NEAREST),
                new TextureSampler().setMipmapFilter(TextureFilterMode.NEAREST),
                new TextureSampler().setMaxAnisotropy(16),
            ];

            const samplers = textureSamplers.map((textureSampler) => samplerCache.getOrCreateSampler(textureSampler));

            assert.equal(new Set(samplers).size, 7);
        });

        it('returns another sampler after a change and the first sampler after the change is reverted', () => {
            const { samplerCache, samplers } = createSubject();
            const textureSampler = new TextureSampler();

            const samplerA = samplerCache.getOrCreateSampler(textureSampler);

            textureSampler.setAddressModeU(TextureAddressMode.CLAMP_TO_EDGE);

            const samplerB = samplerCache.getOrCreateSampler(textureSampler);

            textureSampler.setAddressModeU(TextureAddressMode.REPEAT);

            const samplerC = samplerCache.getOrCreateSampler(textureSampler);

            assert.notEqual(samplerB, samplerA);
            assert.equal(samplerC, samplerA);
            assert.equal(samplers.length, 2);
        });
    });
});
