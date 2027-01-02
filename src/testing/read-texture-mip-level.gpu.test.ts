import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createTestRenderDevice } from './create-test-render-device.ts';
import { readGPUDevice } from './read-gpu-device.ts';
import { readTextureMipLevel } from './read-texture-mip-level.ts';

function createSequence(length: number) {
    return Uint8Array.from({ length }, (_value, i) => i % 251);
}

describe('readTextureMipLevel()', async () => {
    const renderDevice = await createTestRenderDevice();

    it('reads the bytes of mip level 0 row by row from the top', async () => {
        const texture = renderDevice.createMipmappedTexture(2, 3, 'rgba8unorm');
        const bytes = createSequence(24);

        texture.writeBytes(bytes);

        assert.deepEqual([...await readTextureMipLevel(renderDevice, texture.raw, 0)], [...bytes]);
    });

    it('reads a mip level whose rows exceed one aligned row of the buffer', async () => {
        const texture = renderDevice.createMipmappedTexture(65, 2, 'rgba8unorm');
        const bytes = createSequence(520);

        texture.writeBytes(bytes);

        assert.deepEqual([...await readTextureMipLevel(renderDevice, texture.raw, 0)], [...bytes]);
    });

    it('reads the given mip level with its own size', async () => {
        const texture = renderDevice.createMipmappedTexture(5, 2, 'rgba8unorm');
        const bytes = createSequence(8);

        readGPUDevice(renderDevice).queue.writeTexture(
            { texture: texture.raw, mipLevel: 1 },
            bytes,
            { bytesPerRow: 8 },
            [2, 1],
        );

        assert.deepEqual([...await readTextureMipLevel(renderDevice, texture.raw, 1)], [...bytes]);
    });

    it('returns the stored bytes of the format rgba8unorm-srgb without a conversion', async () => {
        const texture = renderDevice.createMipmappedTexture(1, 1, 'rgba8unorm-srgb');

        texture.writeBytes(new Uint8Array([10, 100, 200, 50]));

        assert.deepEqual([...await readTextureMipLevel(renderDevice, texture.raw, 0)], [10, 100, 200, 50]);
    });

    it('throws an Error for a texture of another format', async () => {
        const texture = renderDevice.createMipmappedTexture(1, 1, 'rgba16float');

        await assert.rejects(readTextureMipLevel(renderDevice, texture.raw, 0), {
            name: 'Error',
            message: 'readTextureMipLevel: expected the format rgba8unorm or rgba8unorm-srgb, received rgba16float.',
        });
    });
});
