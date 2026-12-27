import type { RenderDevice, RenderDeviceBuffer } from '../gpu/index.ts';

import type { RenderFramePacket } from './types.ts';

const DEFAULT_DIRECTIONAL_LIGHT_COUNT = 8;
const DEFAULT_POINT_LIGHT_COUNT = 8;
const DEFAULT_SPOT_LIGHT_COUNT = 8;

class RendererPreparePhaseLightResources {
    #renderDevice: RenderDevice;

    #metadataView: DataView;
    #metadataUniformBuffer: RenderDeviceBuffer;

    #directionalLightStorageBuffer: RenderDeviceBuffer;
    #directionalLightStorageBufferVersion: number;

    #pointLightStorageBuffer: RenderDeviceBuffer;
    #pointLightStorageBufferVersion: number;

    #spotLightStorageBuffer: RenderDeviceBuffer;
    #spotLightStorageBufferVersion: number;

    #bindGroupLayout: GPUBindGroupLayout;
    #bindGroup: GPUBindGroup;

    constructor(renderDevice: RenderDevice) {
        this.#renderDevice = renderDevice;

        this.#metadataView = new DataView(new ArrayBuffer(32));
        this.#metadataUniformBuffer = renderDevice.createUniformBuffer(this.#metadataView.byteLength);

        const directionalLightStorageBufferSize = 8 * DEFAULT_DIRECTIONAL_LIGHT_COUNT * Float32Array.BYTES_PER_ELEMENT;

        this.#directionalLightStorageBuffer = renderDevice.createStorageBuffer(directionalLightStorageBufferSize);
        this.#directionalLightStorageBufferVersion = this.#directionalLightStorageBuffer.version;

        const pointLightStorageBufferSize = 8 * DEFAULT_POINT_LIGHT_COUNT * Float32Array.BYTES_PER_ELEMENT;

        this.#pointLightStorageBuffer = renderDevice.createStorageBuffer(pointLightStorageBufferSize);
        this.#pointLightStorageBufferVersion = this.#pointLightStorageBuffer.version;

        const spotLightStorageBufferSize = 16 * DEFAULT_SPOT_LIGHT_COUNT * Float32Array.BYTES_PER_ELEMENT;

        this.#spotLightStorageBuffer = renderDevice.createStorageBuffer(spotLightStorageBufferSize);
        this.#spotLightStorageBufferVersion = this.#spotLightStorageBuffer.version;

        this.#bindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' },
                },
                {
                    binding: 1,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: { type: 'read-only-storage' },
                },
                {
                    binding: 2,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: { type: 'read-only-storage' },
                },
                {
                    binding: 3,
                    visibility: GPUShaderStage.FRAGMENT,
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
        this.#updateMetadataUniformBuffer(framePacket);

        const directionalLightStorageBufferWasResized = this.#updateDirectionalLightStorageBuffer(framePacket);
        const pointLightStorageBufferWasResized = this.#updatePointLightStorageBuffer(framePacket);
        const spotLightStorageBufferWasResized = this.#updateSpotLightStorageBuffer(framePacket);

        if (
            directionalLightStorageBufferWasResized ||
            pointLightStorageBufferWasResized ||
            spotLightStorageBufferWasResized
        ) {
            this.#bindGroup = this.#createBindGroup();
        }
    }

    #updateMetadataUniformBuffer(framePacket: RenderFramePacket) {
        const { ambientLuminance } = framePacket;

        this.#metadataView.setFloat32(0, ambientLuminance.r, true);
        this.#metadataView.setFloat32(4, ambientLuminance.g, true);
        this.#metadataView.setFloat32(8, ambientLuminance.b, true);
        this.#metadataView.setUint32(12, framePacket.directionalLightCount, true);
        this.#metadataView.setUint32(16, framePacket.pointLightCount, true);
        this.#metadataView.setUint32(20, framePacket.spotLightCount, true);

        this.#metadataUniformBuffer.write(this.#metadataView, 0);
    }

    #updateDirectionalLightStorageBuffer(framePacket: RenderFramePacket) {
        this.#directionalLightStorageBuffer.resize(framePacket.directionalLightArray.byteLength);
        this.#directionalLightStorageBuffer.write(framePacket.directionalLightArray, 0);

        if (this.#directionalLightStorageBufferVersion === this.#directionalLightStorageBuffer.version) {
            return false;
        }

        this.#directionalLightStorageBufferVersion = this.#directionalLightStorageBuffer.version;

        return true;
    }

    #updatePointLightStorageBuffer(framePacket: RenderFramePacket) {
        this.#pointLightStorageBuffer.resize(framePacket.pointLightArray.byteLength);
        this.#pointLightStorageBuffer.write(framePacket.pointLightArray, 0);

        if (this.#pointLightStorageBufferVersion === this.#pointLightStorageBuffer.version) {
            return false;
        }

        this.#pointLightStorageBufferVersion = this.#pointLightStorageBuffer.version;

        return true;
    }

    #updateSpotLightStorageBuffer(framePacket: RenderFramePacket) {
        this.#spotLightStorageBuffer.resize(framePacket.spotLightArray.byteLength);
        this.#spotLightStorageBuffer.write(framePacket.spotLightArray, 0);

        if (this.#spotLightStorageBufferVersion === this.#spotLightStorageBuffer.version) {
            return false;
        }

        this.#spotLightStorageBufferVersion = this.#spotLightStorageBuffer.version;

        return true;
    }

    #createBindGroup() {
        return this.#renderDevice.createBindGroup({
            layout: this.#bindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: this.#metadataUniformBuffer.raw,
                },
                {
                    binding: 1,
                    resource: this.#directionalLightStorageBuffer.raw,
                },
                {
                    binding: 2,
                    resource: this.#pointLightStorageBuffer.raw,
                },
                {
                    binding: 3,
                    resource: this.#spotLightStorageBuffer.raw,
                },
            ],
        });
    }
}

export { RendererPreparePhaseLightResources };
