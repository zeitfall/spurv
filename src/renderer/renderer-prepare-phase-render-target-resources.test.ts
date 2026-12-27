import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDevice } from '../gpu/index.ts';

import { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';

import { createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const renderTargetResources = new RendererPreparePhaseRenderTargetResources(renderDevice);

    function findLiveTextures(format: GPUTextureFormat) {
        return fakeDevice.textures.filter((texture) => texture.format === format && texture.destroyCount === 0);
    }

    return { renderTargetResources, findLiveTextures, ...fakeDevice };
}

describe('RendererPreparePhaseRenderTargetResources', () => {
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
            const [hdrTexture] = findLiveTextures('rgba16float');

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
        it('gives both textures the given size', () => {
            const { renderTargetResources, findLiveTextures } = createSubject();

            renderTargetResources.update(800, 600);

            const hdrTextures = findLiveTextures('rgba16float');
            const depthTextures = findLiveTextures('depth32float');

            assert.equal(hdrTextures.length, 1);
            assert.equal(hdrTextures[0].width, 800);
            assert.equal(hdrTextures[0].height, 600);
            assert.equal(depthTextures.length, 1);
            assert.equal(depthTextures[0].width, 800);
            assert.equal(depthTextures[0].height, 600);
        });

        it('keeps the textures and the bind group while the size is unchanged', () => {
            const { renderTargetResources, findLiveTextures, textures, bindGroups } = createSubject();

            renderTargetResources.update(800, 600);

            const { hdrTextureBindGroup } = renderTargetResources;
            const textureCount = textures.length;
            const bindGroupCount = bindGroups.length;

            renderTargetResources.update(800, 600);

            assert.equal(textures.length, textureCount);
            assert.equal(findLiveTextures('rgba16float').length, 1);
            assert.equal(findLiveTextures('depth32float').length, 1);
            assert.equal(bindGroups.length, bindGroupCount);
            assert.equal(renderTargetResources.hdrTextureBindGroup, hdrTextureBindGroup);
        });

        it('replaces both textures and their views when the size changes', () => {
            const { renderTargetResources, findLiveTextures } = createSubject();

            renderTargetResources.update(800, 600);

            const [hdrTextureA] = findLiveTextures('rgba16float');
            const [depthTextureA] = findLiveTextures('depth32float');

            renderTargetResources.update(400, 300);

            const [hdrTextureB] = findLiveTextures('rgba16float');
            const [depthTextureB] = findLiveTextures('depth32float');

            assert.equal(hdrTextureA.destroyCount, 1);
            assert.equal(depthTextureA.destroyCount, 1);
            assert.equal(hdrTextureB.width, 400);
            assert.equal(hdrTextureB.height, 300);
            assert.equal(depthTextureB.width, 400);
            assert.equal(depthTextureB.height, 300);
            assert.equal(renderTargetResources.hdrTextureView, hdrTextureB.view);
            assert.equal(renderTargetResources.depthTextureView, depthTextureB.view);
        });

        it('binds the view of the current HDR texture after each change of the size', () => {
            const { renderTargetResources, findLiveTextures, bindGroupLayouts, bindGroups } = createSubject();

            for (const width of [800, 400]) {
                renderTargetResources.update(width, 300);

                const [hdrTexture] = findLiveTextures('rgba16float');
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
