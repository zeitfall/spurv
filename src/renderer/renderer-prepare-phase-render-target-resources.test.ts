import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { RenderDevice } from '../gpu/index.ts';

import { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';
import { ToneMapper } from './tone-mapper.ts';

import type { RenderFramePacket } from './types.ts';

import { createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const renderTargetResources = new RendererPreparePhaseRenderTargetResources(renderDevice);

    function findLiveTextures(format: GPUTextureFormat, sampleCount: number) {
        return fakeDevice.textures.filter((texture) => {
            return texture.format === format && texture.sampleCount === sampleCount && texture.destroyCount === 0;
        });
    }

    return { renderTargetResources, findLiveTextures, ...fakeDevice };
}

function createFramePacket(msaaSampleCount: number) {
    const framePacket: RenderFramePacket = {
        clearColor: new Color(),
        msaaSampleCount,
        toneMapper: ToneMapper.PBR_NEUTRAL,
        cameraUniformArray: new Float32Array(20),
        instanceCount: 0,
        instanceWorldMatrixArray: new Float32Array(16 * 64),
        instanceIndexToBatchIndex: [],
        batches: [],
        ambientLuminance: new Color(),
        directionalLightCount: 0,
        directionalLightArray: new Float32Array(8 * 8),
        pointLightCount: 0,
        pointLightArray: new Float32Array(8 * 8),
        spotLightCount: 0,
        spotLightArray: new Float32Array(16 * 8),
    };

    return framePacket;
}

describe('RendererPreparePhaseRenderTargetResources', () => {
    describe('msaaSampleCount', () => {
        it('returns 1 before the first update and then the sample count of the last update', () => {
            const { renderTargetResources } = createSubject();

            assert.equal(renderTargetResources.msaaSampleCount, 1);

            for (const msaaSampleCount of [4, 1]) {
                renderTargetResources.update(createFramePacket(msaaSampleCount), 800, 600);

                assert.equal(renderTargetResources.msaaSampleCount, msaaSampleCount);
            }
        });
    });

    describe('msaaTextureView', () => {
        it('returns null before the first update', () => {
            const { renderTargetResources } = createSubject();

            assert.equal(renderTargetResources.msaaTextureView, null);
        });
    });

    describe('hdrTextureFormat', () => {
        it('returns the format of the HDR texture', () => {
            const { renderTargetResources } = createSubject();

            assert.equal(renderTargetResources.hdrTextureFormat, 'rgba16float');
        });
    });

    describe('hdrTextureBindGroupLayout', () => {
        it('makes the HDR texture visible to the fragment stage without filtering', () => {
            const { renderTargetResources, bindGroupLayouts } = createSubject();

            assert.equal(renderTargetResources.hdrTextureBindGroupLayout, bindGroupLayouts[0]);
            assert.deepEqual(bindGroupLayouts[0].entries, [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { sampleType: 'unfilterable-float', viewDimension: '2d' },
                },
            ]);
        });
    });

    describe('hdrTextureBindGroup', () => {
        it('holds the view of the HDR texture before the first update', () => {
            const { renderTargetResources, findLiveTextures, bindGroupLayouts, bindGroups } = createSubject();
            const [hdrTexture] = findLiveTextures('rgba16float', 1);

            assert.equal(bindGroups.length, 1);
            assert.equal(renderTargetResources.hdrTextureBindGroup, bindGroups[0]);
            assert.equal(bindGroups[0].layout, bindGroupLayouts[0]);
            assert.equal(bindGroups[0].entries.length, 1);
            assert.equal(bindGroups[0].entries[0].binding, 0);
            assert.equal(bindGroups[0].entries[0].resource, hdrTexture.view);
        });
    });

    describe('depthTextureFormat', () => {
        it('returns the format of the depth texture', () => {
            const { renderTargetResources } = createSubject();

            assert.equal(renderTargetResources.depthTextureFormat, 'depth32float');
        });
    });

    describe('update()', () => {
        it('gives the HDR and depth textures the given size and creates no MSAA texture for one sample', () => {
            const { renderTargetResources, findLiveTextures, textures } = createSubject();

            renderTargetResources.update(createFramePacket(1), 800, 600);

            const liveTextures = textures.filter((texture) => texture.destroyCount === 0);
            const [hdrTexture] = findLiveTextures('rgba16float', 1);
            const [depthTexture] = findLiveTextures('depth32float', 1);

            assert.equal(liveTextures.length, 2);
            assert.equal(hdrTexture.width, 800);
            assert.equal(hdrTexture.height, 600);
            assert.equal(depthTexture.width, 800);
            assert.equal(depthTexture.height, 600);
            assert.equal(renderTargetResources.msaaTextureView, null);
        });

        it('creates an MSAA texture with the size and the format of the HDR texture for 4 samples', () => {
            const { renderTargetResources, findLiveTextures, textures } = createSubject();

            renderTargetResources.update(createFramePacket(4), 800, 600);

            const liveTextures = textures.filter((texture) => texture.destroyCount === 0);
            const [msaaTexture] = findLiveTextures('rgba16float', 4);
            const [hdrTexture] = findLiveTextures('rgba16float', 1);
            const [depthTexture] = findLiveTextures('depth32float', 4);

            assert.equal(liveTextures.length, 3);
            assert.equal(msaaTexture.width, 800);
            assert.equal(msaaTexture.height, 600);
            assert.equal(hdrTexture.width, 800);
            assert.equal(hdrTexture.height, 600);
            assert.equal(depthTexture.width, 800);
            assert.equal(depthTexture.height, 600);
            assert.equal(renderTargetResources.msaaTextureView, msaaTexture.view);
            assert.equal(renderTargetResources.hdrTextureView, hdrTexture.view);
            assert.equal(renderTargetResources.depthTextureView, depthTexture.view);
        });

        it('keeps the textures and the bind group while the size and the sample count are unchanged', () => {
            for (const msaaSampleCount of [1, 4]) {
                const { renderTargetResources, textures, bindGroups } = createSubject();

                renderTargetResources.update(createFramePacket(msaaSampleCount), 800, 600);

                const {
                    msaaTextureView,
                    hdrTextureView,
                    hdrTextureBindGroup,
                    depthTextureView,
                } = renderTargetResources;

                const textureCount = textures.length;
                const bindGroupCount = bindGroups.length;

                renderTargetResources.update(createFramePacket(msaaSampleCount), 800, 600);

                assert.equal(textures.length, textureCount);
                assert.equal(bindGroups.length, bindGroupCount);
                assert.equal(renderTargetResources.msaaTextureView, msaaTextureView);
                assert.equal(renderTargetResources.hdrTextureView, hdrTextureView);
                assert.equal(renderTargetResources.hdrTextureBindGroup, hdrTextureBindGroup);
                assert.equal(renderTargetResources.depthTextureView, depthTextureView);
            }
        });

        it('replaces every texture and its view when the size changes', () => {
            const { renderTargetResources, findLiveTextures, textures } = createSubject();

            renderTargetResources.update(createFramePacket(4), 800, 600);

            const texturesA = textures.filter((texture) => texture.destroyCount === 0);

            renderTargetResources.update(createFramePacket(4), 400, 300);

            const texturesB = textures.filter((texture) => texture.destroyCount === 0);
            const [msaaTexture] = findLiveTextures('rgba16float', 4);
            const [hdrTexture] = findLiveTextures('rgba16float', 1);
            const [depthTexture] = findLiveTextures('depth32float', 4);

            assert.deepEqual(texturesA.map((texture) => texture.destroyCount), [1, 1, 1]);
            assert.deepEqual(texturesB.map(({ width, height }) => [width, height]), [
                [400, 300],
                [400, 300],
                [400, 300],
            ]);
            assert.equal(renderTargetResources.msaaTextureView, msaaTexture.view);
            assert.equal(renderTargetResources.hdrTextureView, hdrTexture.view);
            assert.equal(renderTargetResources.depthTextureView, depthTexture.view);
        });

        it('replaces only the MSAA and depth textures when the sample count changes', () => {
            const { renderTargetResources, findLiveTextures, textures } = createSubject();

            renderTargetResources.update(createFramePacket(1), 800, 600);

            const { hdrTextureView, hdrTextureBindGroup } = renderTargetResources;

            for (const msaaSampleCount of [4, 1, 4]) {
                const { depthTextureView } = renderTargetResources;

                renderTargetResources.update(createFramePacket(msaaSampleCount), 800, 600);

                const liveTextures = textures.filter((texture) => texture.destroyCount === 0);
                const msaaTextureViews = findLiveTextures('rgba16float', 4).map((texture) => texture.view);
                const [msaaTextureView = null] = msaaTextureViews;
                const [depthTexture] = findLiveTextures('depth32float', msaaSampleCount);
                const msaaTextureCount = msaaSampleCount === 1 ? 0 : 1;

                assert.equal(liveTextures.length, 2 + msaaTextureCount);
                assert.equal(msaaTextureViews.length, msaaTextureCount);
                assert.equal(renderTargetResources.msaaTextureView, msaaTextureView);
                assert.notEqual(renderTargetResources.depthTextureView, depthTextureView);
                assert.equal(renderTargetResources.depthTextureView, depthTexture.view);
                assert.equal(renderTargetResources.hdrTextureView, hdrTextureView);
                assert.equal(renderTargetResources.hdrTextureBindGroup, hdrTextureBindGroup);
            }
        });

        it('applies a size and a sample count that change together', () => {
            const { renderTargetResources, textures } = createSubject();

            function readLiveTextures() {
                const liveTextures = textures.filter((texture) => texture.destroyCount === 0);

                return liveTextures.map(({ format, width, height, sampleCount }) => {
                    return `${format} ${width} ${height} ${sampleCount}`;
                }).sort();
            }

            renderTargetResources.update(createFramePacket(1), 800, 600);
            renderTargetResources.update(createFramePacket(4), 400, 300);

            assert.deepEqual(readLiveTextures(), [
                'depth32float 400 300 4',
                'rgba16float 400 300 1',
                'rgba16float 400 300 4',
            ]);

            renderTargetResources.update(createFramePacket(1), 200, 100);

            assert.deepEqual(readLiveTextures(), ['depth32float 200 100 1', 'rgba16float 200 100 1']);
        });

        it('binds the view of the current HDR texture after each change of the size', () => {
            const { renderTargetResources, findLiveTextures, bindGroupLayouts, bindGroups } = createSubject();

            for (const width of [800, 400]) {
                renderTargetResources.update(createFramePacket(4), width, 300);

                const [hdrTexture] = findLiveTextures('rgba16float', 1);
                const bindGroup = bindGroups[bindGroups.length - 1];

                assert.equal(renderTargetResources.hdrTextureBindGroup, bindGroup);
                assert.equal(bindGroup.layout, bindGroupLayouts[0]);
                assert.equal(bindGroup.entries.length, 1);
                assert.equal(bindGroup.entries[0].binding, 0);
                assert.equal(bindGroup.entries[0].resource, hdrTexture.view);
            }
        });
    });
});
