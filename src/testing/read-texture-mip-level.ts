import type { RenderDevice } from '../gpu/index.ts';

import { readGPUDevice } from './read-gpu-device.ts';

const TEXTURE_FORMATS: ReadonlyArray<GPUTextureFormat> = Object.freeze(['rgba8unorm', 'rgba8unorm-srgb']);
const BYTES_PER_TEXEL = 4;
const BYTES_PER_ROW_ALIGNMENT = 256;

/**
 * Creates an array with the bytes of one mip level of the given texture, row by row from the top.
 *
 * @param renderDevice - The render device that owns the texture.
 * @param texture - The texture to read.
 * @param mipLevel - The index of the mip level.
 *
 * @throws Error if the format of the texture is neither `rgba8unorm` nor `rgba8unorm-srgb`.
 *
 * @remarks Each texel has four bytes, in the order red, green, blue, and alpha.
 * @remarks The bytes of the format `rgba8unorm-srgb` are returned as they are stored, without a conversion.
 * @remarks The mip level is read once the GPU has finished the work submitted before the call.
 */
async function readTextureMipLevel(renderDevice: RenderDevice, texture: GPUTexture, mipLevel: number) {
    if (TEXTURE_FORMATS.includes(texture.format) === false) {
        throw new Error(`readTextureMipLevel: expected the format ${TEXTURE_FORMATS.join(' or ')}, received ${texture.format}.`);
    }

    const gpuDevice = readGPUDevice(renderDevice);

    const mipLevelWidth = Math.max(1, Math.floor(texture.width / Math.pow(2, mipLevel)));
    const mipLevelHeight = Math.max(1, Math.floor(texture.height / Math.pow(2, mipLevel)));
    const mipLevelRowLength = BYTES_PER_TEXEL * mipLevelWidth;
    const mipLevelBytes = new Uint8Array(mipLevelRowLength * mipLevelHeight);

    const bufferRowLength = BYTES_PER_ROW_ALIGNMENT * Math.ceil(mipLevelRowLength / BYTES_PER_ROW_ALIGNMENT);

    const gpuBuffer = gpuDevice.createBuffer({
        size: bufferRowLength * mipLevelHeight,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });

    const commandEncoder = gpuDevice.createCommandEncoder();

    commandEncoder.copyTextureToBuffer(
        { texture, mipLevel },
        { buffer: gpuBuffer, bytesPerRow: bufferRowLength },
        [mipLevelWidth, mipLevelHeight],
    );

    gpuDevice.queue.submit([commandEncoder.finish()]);

    await gpuBuffer.mapAsync(GPUMapMode.READ);

    const bufferBytes = new Uint8Array(gpuBuffer.getMappedRange());

    for (let rowIndex = 0; rowIndex < mipLevelHeight; rowIndex++) {
        const bufferRowStart = rowIndex * bufferRowLength;
        const bufferRow = bufferBytes.subarray(bufferRowStart, bufferRowStart + mipLevelRowLength);

        mipLevelBytes.set(bufferRow, rowIndex * mipLevelRowLength);
    }

    gpuBuffer.destroy();

    return mipLevelBytes;
}

export { readTextureMipLevel };
