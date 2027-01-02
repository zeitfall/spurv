import type { RenderDevice } from '../gpu/index.ts';

import { createFakeCanvas } from './create-fake-canvas.ts';

/**
 * Looks up the WebGPU device of the given render device.
 *
 * @param renderDevice - The render device.
 *
 * @throws Error if the render device configures no canvas context.
 *
 * @remarks A render device does not expose its WebGPU device, so the device is read from the context of a fake canvas.
 */
function readGPUDevice(renderDevice: RenderDevice) {
    const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(1, 1));
    const canvasConfiguration = canvasContext.getConfiguration();

    if (canvasConfiguration === null) {
        throw new Error('readGPUDevice: expected a configured canvas context, received none.');
    }

    canvasContext.unconfigure();

    return canvasConfiguration.device;
}

export { readGPUDevice };
