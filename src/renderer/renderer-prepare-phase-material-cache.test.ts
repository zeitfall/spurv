import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDevice } from '../gpu/index.ts';

import { NormalMaterial, StandardMaterial } from '../materials/index.ts';

import { RendererPreparePhaseMaterialCache } from './renderer-prepare-phase-material-cache.ts';

import { assertArrayClose, createFakeGPUDevice } from '../testing/index.ts';

function createSubject() {
    const fakeDevice = createFakeGPUDevice();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, 'rgba8unorm');
    const materialCache = new RendererPreparePhaseMaterialCache(renderDevice);

    return { materialCache, ...fakeDevice };
}

describe('RendererPreparePhaseMaterialCache', () => {
    describe('bindGroupLayout', () => {
        it('makes the uniform buffer of the parameters visible to the fragment stage', () => {
            const { materialCache, bindGroupLayouts } = createSubject();

            assert.equal(materialCache.bindGroupLayout, bindGroupLayouts[0]);
            assert.deepEqual(bindGroupLayouts[0].entries, [
                { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
            ]);
        });
    });

    describe('updateOrCreateBindGroup()', () => {
        it('writes the parameters into a uniform buffer of the size that the shader states', () => {
            const { materialCache, buffers, bufferWrites, bindGroupLayouts, bindGroups } = createSubject();
            const material = new StandardMaterial().setMetallic(0.4).setRoughness(0.6).setReflectance(0.8);

            material.baseColor.set(0.1, 0.2, 0.3);

            const bindGroup = materialCache.updateOrCreateBindGroup(material);

            assert.equal(bindGroup, bindGroups[0]);
            assert.equal(bindGroups[0].layout, bindGroupLayouts[0]);
            assert.equal(bindGroups[0].entries.length, 1);
            assert.equal(bindGroups[0].entries[0].binding, 0);
            assert.equal(bindGroups[0].entries[0].resource, buffers[0]);
            assert.equal(buffers[0].usage & GPUBufferUsage.UNIFORM, GPUBufferUsage.UNIFORM);
            assert.equal(buffers[0].size, 32);
            assert.equal(bufferWrites.length, 1);
            assertArrayClose(new Float32Array(buffers[0].contents), [0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 0, 0], 1e-6);
        });

        it('returns null and creates no buffer for a material without parameters', () => {
            const { materialCache, buffers, bindGroups } = createSubject();

            const bindGroup = materialCache.updateOrCreateBindGroup(new NormalMaterial());

            assert.equal(bindGroup, null);
            assert.equal(buffers.length, 0);
            assert.equal(bindGroups.length, 0);
        });

        it('returns the same bind group and writes nothing for an unchanged material', () => {
            const { materialCache, bufferWrites, bindGroups } = createSubject();
            const material = new StandardMaterial();

            const bindGroupA = materialCache.updateOrCreateBindGroup(material);
            const bindGroupB = materialCache.updateOrCreateBindGroup(material);

            assert.equal(bindGroupB, bindGroupA);
            assert.equal(bindGroups.length, 1);
            assert.equal(bufferWrites.length, 1);
        });

        it('writes the parameters once when the base color changes in place and keeps the bind group', () => {
            const { materialCache, buffers, bufferWrites } = createSubject();
            const material = new StandardMaterial();

            const bindGroupA = materialCache.updateOrCreateBindGroup(material);

            material.baseColor.set(0.5, 0.25, 0);
            materialCache.updateOrCreateBindGroup(material);

            const bindGroupB = materialCache.updateOrCreateBindGroup(material);

            assert.equal(bindGroupB, bindGroupA);
            assert.equal(bufferWrites.length, 2);
            assert.deepEqual([...new Float32Array(buffers[0].contents, 0, 3)], [0.5, 0.25, 0]);
        });

        it('writes the parameters again when a method assigns a parameter', () => {
            const { materialCache, buffers, bufferWrites } = createSubject();
            const material = new StandardMaterial();

            materialCache.updateOrCreateBindGroup(material);
            material.setRoughness(0.25);
            materialCache.updateOrCreateBindGroup(material);

            assert.equal(bufferWrites.length, 2);
            assert.equal(new Float32Array(buffers[0].contents)[4], 0.25);
        });

        it('creates a buffer and a bind group for each material', () => {
            const { materialCache, buffers, bindGroups } = createSubject();

            const bindGroupA = materialCache.updateOrCreateBindGroup(new StandardMaterial());
            const bindGroupB = materialCache.updateOrCreateBindGroup(new StandardMaterial());

            assert.notEqual(bindGroupB, bindGroupA);
            assert.equal(buffers.length, 2);
            assert.equal(bindGroups[1].entries[0].resource, buffers[1]);
        });
    });
});
