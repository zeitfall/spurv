import type { RenderDevice, RenderDeviceBuffer } from '../gpu/index.ts';

import type { RenderFramePacket } from './types.ts';

const DEFAULT_INSTANCE_COUNT = 64;

class RendererPreparePhaseInstanceResources {
    #renderDevice: RenderDevice;

    #storageBuffer: RenderDeviceBuffer;
    #storageBufferVersion: number;

    #bindGroupLayout: GPUBindGroupLayout;
    #bindGroup: GPUBindGroup;

    constructor(renderDevice: RenderDevice) {
        this.#renderDevice = renderDevice;

        const storageBufferSize = 16 * DEFAULT_INSTANCE_COUNT * Float32Array.BYTES_PER_ELEMENT;

        this.#storageBuffer = renderDevice.createStorageBuffer(storageBufferSize);
        this.#storageBufferVersion = this.#storageBuffer.version;

        this.#bindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX,
                    buffer: { type: 'read-only-storage' },
                },
            ],
        });

        this.#bindGroup = this.#createBindGroup();
    }

    get bindGroupLayout() {
        return this.#bindGroupLayout;
    }

    get bindGroup() {
        return this.#bindGroup;
    }

    update(framePacket: RenderFramePacket) {
        this.#storageBuffer.resize(framePacket.instanceWorldMatrixArray.byteLength);
        this.#storageBuffer.write(framePacket.instanceWorldMatrixArray, 0);

        if (this.#storageBufferVersion !== this.#storageBuffer.version) {
            this.#storageBufferVersion = this.#storageBuffer.version;

            this.#bindGroup = this.#createBindGroup();
        }
    }

    #createBindGroup() {
        return this.#renderDevice.createBindGroup({
            layout: this.#bindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: this.#storageBuffer.raw,
                },
            ],
        });
    }
}

export { RendererPreparePhaseInstanceResources };
