import type { RGBAImage } from './types.ts';

const CANVAS_FORMAT = 'rgba8unorm';
const BYTES_PER_PIXEL = 4;
const BYTES_PER_ROW_ALIGNMENT = 256;

/**
 * Creates an image with the pixels of the current texture of the given canvas context.
 *
 * @param canvasContext - The context of a canvas whose format is `rgba8unorm`.
 *
 * @throws Error if the context is not configured or its format is not `rgba8unorm`.
 *
 * @remarks The image is read once the GPU has finished the work submitted before the call.
 */
async function readCanvasImage(canvasContext: GPUCanvasContext) {
    const canvasConfiguration = canvasContext.getConfiguration();

    if (canvasConfiguration === null) {
        throw new Error('readCanvasImage: expected a configured canvas context, received none.');
    }

    const canvasFormat = canvasConfiguration.format;

    if (canvasFormat !== CANVAS_FORMAT) {
        throw new Error(`readCanvasImage: expected the format ${CANVAS_FORMAT}, received ${canvasFormat}.`);
    }

    const gpuDevice = canvasConfiguration.device;
    const gpuTexture = canvasContext.getCurrentTexture();

    const imageWidth = gpuTexture.width;
    const imageHeight = gpuTexture.height;
    const imageRowLength = BYTES_PER_PIXEL * imageWidth;

    const bufferRowLength = BYTES_PER_ROW_ALIGNMENT * Math.ceil(imageRowLength / BYTES_PER_ROW_ALIGNMENT);
    const gpuBuffer = gpuDevice.createBuffer({
        size: bufferRowLength * imageHeight,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });

    const commandEncoder = gpuDevice.createCommandEncoder();

    commandEncoder.copyTextureToBuffer(
        { texture: gpuTexture },
        { buffer: gpuBuffer, bytesPerRow: bufferRowLength },
        [imageWidth, imageHeight],
    );

    gpuDevice.queue.submit([commandEncoder.finish()]);

    await gpuBuffer.mapAsync(GPUMapMode.READ);

    const bufferBytes = new Uint8Array(gpuBuffer.getMappedRange());
    const image: RGBAImage = {
        width: imageWidth,
        height: imageHeight,
        pixels: new Uint8Array(imageRowLength * imageHeight),
    };

    for (let rowIndex = 0; rowIndex < imageHeight; rowIndex++) {
        const bufferRowStart = rowIndex * bufferRowLength;
        const bufferRow = bufferBytes.subarray(bufferRowStart, bufferRowStart + imageRowLength);

        image.pixels.set(bufferRow, rowIndex * imageRowLength);
    }

    gpuBuffer.destroy();

    return image;
}

export { readCanvasImage };
