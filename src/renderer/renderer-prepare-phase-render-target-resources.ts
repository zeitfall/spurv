import type { RenderDevice, RenderDeviceTexture } from '../gpu/index.ts';

class RendererPreparePhaseRenderTargetResources {
    #renderDevice: RenderDevice;

    #hdrTexture: RenderDeviceTexture;
    #hdrTextureVersion: number;
    #hdrTextureBindGroupLayout: GPUBindGroupLayout;
    #hdrTextureBindGroup: GPUBindGroup;

    #depthTexture: RenderDeviceTexture;

    constructor(renderDevice: RenderDevice) {
        this.#renderDevice = renderDevice;

        this.#hdrTexture = renderDevice.createColorTargetTexture(1, 1, 'rgba16float');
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

        this.#depthTexture = renderDevice.createDepthTexture(1, 1);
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

    update(width: number, height: number) {
        this.#updateHDRTextureResources(width, height);

        this.#depthTexture.resize(width, height);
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
}

export { RendererPreparePhaseRenderTargetResources };
