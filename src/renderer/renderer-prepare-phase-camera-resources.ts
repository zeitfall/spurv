import type { RenderDevice, RenderDeviceBuffer } from '../gpu/index.ts';

import type { RenderFramePacket } from './types.ts';

const UNIFORM_ARRAY_LENGTH = 20;

class RendererPreparePhaseCameraResources {
    #uniformBuffer: RenderDeviceBuffer;

    #bindGroupLayout: GPUBindGroupLayout;
    #bindGroup: GPUBindGroup;

    constructor(renderDevice: RenderDevice) {
        const uniformBufferSize = UNIFORM_ARRAY_LENGTH * Float32Array.BYTES_PER_ELEMENT;

        this.#uniformBuffer = renderDevice.createUniformBuffer(uniformBufferSize);

        this.#bindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' },
                },
            ],
        });

        this.#bindGroup = renderDevice.createBindGroup({
            layout: this.#bindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: this.#uniformBuffer.raw,
                },
            ],
        });
    }

    get bindGroupLayout() {
        return this.#bindGroupLayout;
    }

    get bindGroup() {
        return this.#bindGroup;
    }

    update(framePacket: RenderFramePacket) {
        this.#uniformBuffer.write(framePacket.cameraUniformArray, 0);
    }
}

export { RendererPreparePhaseCameraResources };
