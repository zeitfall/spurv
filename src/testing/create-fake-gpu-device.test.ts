import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createFakeGPUDevice } from './create-fake-gpu-device.ts';

describe('createFakeGPUDevice()', () => {
    it('provides the flags of WebGPU as global objects', () => {
        createFakeGPUDevice();

        assert.equal(GPUBufferUsage.UNIFORM, 64);
        assert.equal(GPUTextureUsage.RENDER_ATTACHMENT, 16);
        assert.equal(GPUShaderStage.FRAGMENT, 2);
    });

    it('records the created objects in the order of their creation', () => {
        const { gpuDevice, buffers, shaderModules } = createFakeGPUDevice();

        const bufferA = gpuDevice.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM });
        const bufferB = gpuDevice.createBuffer({ size: 32, usage: GPUBufferUsage.STORAGE });
        const shaderModule = gpuDevice.createShaderModule({ code: 'code' });

        assert.equal(buffers.length, 2);
        assert.equal(buffers[0], bufferA);
        assert.equal(buffers[1], bufferB);
        assert.equal(buffers[1].size, 32);
        assert.equal(shaderModules.length, 1);
        assert.equal(shaderModules[0], shaderModule);
        assert.equal(shaderModules[0].code, 'code');
    });

    it('records each write and changes the contents of the buffer', () => {
        const { gpuDevice, buffers, bufferWrites } = createFakeGPUDevice();
        const buffer = gpuDevice.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM });
        const data = new Float32Array([5, 6]);

        gpuDevice.queue.writeBuffer(buffer, 4, data);

        assert.equal(bufferWrites.length, 1);
        assert.equal(bufferWrites[0].buffer, buffer);
        assert.equal(bufferWrites[0].bufferOffset, 4);
        assert.equal(bufferWrites[0].data, data);
        assert.deepEqual([...new Float32Array(buffers[0].contents)], [0, 5, 6, 0]);
    });

    it('throws an Error for a write whose byte length is not a multiple of 4', () => {
        const { gpuDevice } = createFakeGPUDevice();
        const buffer = gpuDevice.createBuffer({ size: 16, usage: GPUBufferUsage.INDEX });

        assert.throws(() => gpuDevice.queue.writeBuffer(buffer, 0, new Uint16Array(3)), {
            name: 'Error',
            message: 'writeBuffer: expected a byte length that is a multiple of 4, received 6.',
        });
    });

    it('throws an Error for a write to a destroyed buffer', () => {
        const { gpuDevice } = createFakeGPUDevice();
        const buffer = gpuDevice.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM });

        buffer.destroy();

        assert.throws(() => gpuDevice.queue.writeBuffer(buffer, 0, new Float32Array(4)), {
            name: 'Error',
            message: 'writeBuffer: expected a buffer that is not destroyed, received a destroyed buffer.',
        });
    });

    it('throws an Error for a data offset other than 0', () => {
        const { gpuDevice } = createFakeGPUDevice();
        const buffer = gpuDevice.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM });

        assert.throws(() => gpuDevice.queue.writeBuffer(buffer, 0, new Float32Array(4), 2), {
            name: 'Error',
            message: 'writeBuffer: expected the data offset 0, received 2.',
        });
    });

    it('records each write of bytes and of an image bitmap to a texture', () => {
        const { gpuDevice, bytesWrites, imageBitmapWrites } = createFakeGPUDevice();

        const texture = gpuDevice.createTexture({
            size: [2, 1],
            format: 'rgba8unorm',
            usage: GPUTextureUsage.COPY_DST,
        });

        const data = new Uint8Array(8);
        const imageBitmap = { width: 2, height: 1 } as ImageBitmap;

        gpuDevice.queue.writeTexture({ texture }, data, { bytesPerRow: 8 }, [2, 1]);
        gpuDevice.queue.copyExternalImageToTexture({ source: imageBitmap }, { texture }, [2, 1]);

        assert.equal(bytesWrites.length, 1);
        assert.equal(bytesWrites[0].texture, texture);
        assert.equal(bytesWrites[0].data, data);
        assert.equal(imageBitmapWrites.length, 1);
        assert.equal(imageBitmapWrites[0].texture, texture);
        assert.equal(imageBitmapWrites[0].imageBitmap, imageBitmap);
    });

    it('throws an Error for a write to a destroyed texture', () => {
        const { gpuDevice } = createFakeGPUDevice();

        const texture = gpuDevice.createTexture({
            size: [2, 1],
            format: 'rgba8unorm',
            usage: GPUTextureUsage.COPY_DST,
        });

        const imageBitmap = { width: 2, height: 1 } as ImageBitmap;

        texture.destroy();

        assert.throws(() => gpuDevice.queue.writeTexture({ texture }, new Uint8Array(8), { bytesPerRow: 8 }, [2, 1]), {
            name: 'Error',
            message: 'writeTexture: expected a texture that is not destroyed, received a destroyed texture.',
        });
        assert.throws(() => gpuDevice.queue.copyExternalImageToTexture({ source: imageBitmap }, { texture }, [2, 1]), {
            name: 'Error',
            message: 'copyExternalImageToTexture: expected a texture that is not destroyed, received a destroyed texture.',
        });
    });

    it('counts the calls that destroy a buffer or a texture', () => {
        const { gpuDevice, buffers, textures } = createFakeGPUDevice();
        const buffer = gpuDevice.createBuffer({ size: 16, usage: GPUBufferUsage.VERTEX });

        const texture = gpuDevice.createTexture({
            size: [4, 2],
            format: 'rgba8unorm',
            usage: GPUTextureUsage.RENDER_ATTACHMENT,
        });

        buffer.destroy();
        texture.destroy();
        texture.destroy();

        assert.equal(buffers[0].destroyCount, 1);
        assert.equal(textures[0].destroyCount, 2);
    });

    it('creates the same view of a texture on every call', () => {
        const { gpuDevice, textures } = createFakeGPUDevice();

        const texture = gpuDevice.createTexture({
            size: [4, 2],
            format: 'rgba8unorm',
            usage: GPUTextureUsage.RENDER_ATTACHMENT,
        });

        assert.equal(texture.createView(), textures[0].view);
        assert.equal(texture.createView(), textures[0].view);
    });
});
