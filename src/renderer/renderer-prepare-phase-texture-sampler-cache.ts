import type { RenderDevice } from '../gpu/index.ts';

import { TextureFilterMode, type TextureSampler } from '../textures/index.ts';

class RendererPreparePhaseTextureSamplerCache {
    #renderDevice: RenderDevice;

    #samplers: Map<string, GPUSampler>;

    constructor(renderDevice: RenderDevice) {
        this.#renderDevice = renderDevice;

        this.#samplers = new Map();
    }

    getOrCreateSampler(textureSampler: TextureSampler) {
        const samplerDescriptor = this.#createSamplerDescriptor(textureSampler);
        const samplerKey = this.#getSamplerKey(samplerDescriptor);
        let sampler = this.#samplers.get(samplerKey) ?? null;

        if (sampler === null) {
            sampler = this.#renderDevice.createSampler(samplerDescriptor);

            this.#samplers.set(samplerKey, sampler);
        }

        return sampler;
    }

    #createSamplerDescriptor(textureSampler: TextureSampler) {
        const descriptor: GPUSamplerDescriptor = {
            addressModeU: textureSampler.addressModeU,
            addressModeV: textureSampler.addressModeV,
            magFilter: textureSampler.magFilter,
            minFilter: textureSampler.minFilter,
            mipmapFilter: textureSampler.mipmapFilter,
            maxAnisotropy: textureSampler.maxAnisotropy,
        };

        if (
            descriptor.magFilter !== TextureFilterMode.LINEAR ||
            descriptor.minFilter !== TextureFilterMode.LINEAR ||
            descriptor.mipmapFilter !== TextureFilterMode.LINEAR
        ) {
            descriptor.maxAnisotropy = 1;
        }

        return descriptor;
    }

    #getSamplerKey(descriptor: GPUSamplerDescriptor) {
        return [
            descriptor.addressModeU,
            descriptor.addressModeV,
            descriptor.magFilter,
            descriptor.minFilter,
            descriptor.mipmapFilter,
            descriptor.maxAnisotropy,
        ].join('-');
    }
}

export { RendererPreparePhaseTextureSamplerCache };
