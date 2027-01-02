import type { RenderDevice, RenderDeviceTexture } from '../gpu/index.ts';

import type { RenderFramePacket } from './types.ts';

const COLOR_TEXTURE_FORMAT = 'rgba16float';

class RendererPreparePhaseRenderTargetResources {
    #renderDevice: RenderDevice;

    #msaaSampleCount: number;
    #msaaTexture: RenderDeviceTexture | null;

    #hdrTexture: RenderDeviceTexture;
    #hdrTextureVersion: number;
    #hdrTextureBindGroupLayout: GPUBindGroupLayout;
    #hdrTextureBindGroup: GPUBindGroup;

    #depthTexture: RenderDeviceTexture;

    constructor(renderDevice: RenderDevice) {
        this.#renderDevice = renderDevice;

        this.#msaaSampleCount = 1;
        this.#msaaTexture = null;

        this.#hdrTexture = renderDevice.createColorTargetTexture(1, 1, COLOR_TEXTURE_FORMAT);
        this.#hdrTextureVersion = this.#hdrTexture.version;

        this.#hdrTextureBindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { sampleType: 'unfilterable-float', viewDimension: '2d' },
                },
            ],
        });

        this.#hdrTextureBindGroup = this.#createHDRTextureBindGroup();

        this.#depthTexture = renderDevice.createDepthTexture(1, 1, this.#msaaSampleCount);
    }

    get msaaSampleCount() {
        return this.#msaaSampleCount;
    }

    get msaaTextureView() {
        if (this.#msaaTexture === null) {
            return null;
        }

        return this.#msaaTexture.view;
    }

    get hdrTextureFormat() {
        return this.#hdrTexture.raw.format;
    }

    get hdrTextureView() {
        return this.#hdrTexture.view;
    }

    get hdrTextureBindGroupLayout() {
        return this.#hdrTextureBindGroupLayout;
    }

    get hdrTextureBindGroup() {
        return this.#hdrTextureBindGroup;
    }

    get depthTextureFormat() {
        return this.#depthTexture.raw.format;
    }

    get depthTextureView() {
        return this.#depthTexture.view;
    }

    update(framePacket: RenderFramePacket, width: number, height: number) {
        this.#msaaSampleCount = framePacket.msaaSampleCount;

        this.#updateMSAATexture(width, height);
        this.#updateHDRTextureResources(width, height);
        this.#updateDepthTexture(width, height);
    }

    #updateMSAATexture(width: number, height: number) {
        if (this.#msaaTexture !== null && this.#msaaTexture.raw.sampleCount === this.#msaaSampleCount) {
            this.#msaaTexture.resize(width, height);

            return;
        }

        if (this.#msaaTexture !== null) {
            this.#msaaTexture.destroy();
            this.#msaaTexture = null;
        }

        if (this.#msaaSampleCount !== 1) {
            this.#msaaTexture = this.#renderDevice.createMultisampledTexture(
                width,
                height,
                COLOR_TEXTURE_FORMAT,
                this.#msaaSampleCount,
            );
        }
    }

    #updateHDRTextureResources(width: number, height: number) {
        this.#hdrTexture.resize(width, height);

        if (this.#hdrTextureVersion !== this.#hdrTexture.version) {
            this.#hdrTextureVersion = this.#hdrTexture.version;

            this.#hdrTextureBindGroup = this.#createHDRTextureBindGroup();
        }
    }

    #createHDRTextureBindGroup() {
        return this.#renderDevice.createBindGroup({
            layout: this.#hdrTextureBindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: this.#hdrTexture.view,
                },
            ],
        });
    }

    #updateDepthTexture(width: number, height: number) {
        if (this.#depthTexture.raw.sampleCount === this.#msaaSampleCount) {
            this.#depthTexture.resize(width, height);

            return;
        }

        this.#depthTexture.destroy();
        this.#depthTexture = this.#renderDevice.createDepthTexture(width, height, this.#msaaSampleCount);
    }
}

export { RendererPreparePhaseRenderTargetResources };
