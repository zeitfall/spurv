import type { RenderDevice, RenderDeviceTexture } from '../gpu/index.ts';

import {
    getTextureFormat,
    getTextureSource,
    type Texture,
} from '../textures/index.ts';

import type { RendererPreparePhaseTextureMipLevelGenerator } from './renderer-prepare-phase-texture-mip-level-generator.ts';

interface RendererPreparePhaseTextureRecord {
    renderDeviceTexture: RenderDeviceTexture;
    sourceVersion: number;
}

class RendererPreparePhaseTextureCache {
    #renderDevice: RenderDevice;

    #textureMipLevelGenerator: RendererPreparePhaseTextureMipLevelGenerator;

    #textureRecords: WeakMap<Texture, RendererPreparePhaseTextureRecord>;

    constructor(
        renderDevice: RenderDevice,
        textureMipLevelGenerator: RendererPreparePhaseTextureMipLevelGenerator,
    ) {
        this.#renderDevice = renderDevice;

        this.#textureMipLevelGenerator = textureMipLevelGenerator;

        this.#textureRecords = new WeakMap();
    }

    updateOrCreateTextureView(texture: Texture) {
        const textureSource = getTextureSource(texture);

        if (textureSource === null) {
            return null;
        }

        let textureRecord = this.#textureRecords.get(texture) ?? null;

        if (textureRecord === null) {
            textureRecord = { renderDeviceTexture: this.#createRenderDeviceTexture(texture), sourceVersion: -1 };

            this.#textureRecords.set(texture, textureRecord);
        }
        else if (textureRecord.sourceVersion === texture.version) {
            return textureRecord.renderDeviceTexture.view;
        }

        if (
            textureRecord.renderDeviceTexture.raw.width !== texture.width ||
            textureRecord.renderDeviceTexture.raw.height !== texture.height
        ) {
            textureRecord.renderDeviceTexture.destroy();
            textureRecord.renderDeviceTexture = this.#createRenderDeviceTexture(texture);
        }

        if (textureSource instanceof Uint8ClampedArray) {
            textureRecord.renderDeviceTexture.writeBytes(textureSource);
        }
        else {
            if (textureSource.width === 0 || textureSource.height === 0) {
                throw new Error('RendererPreparePhaseTextureCache.updateOrCreateTextureView: expected an open image bitmap, received a closed image bitmap.');
            }

            textureRecord.renderDeviceTexture.writeImageBitmap(textureSource);
        }

        this.#textureMipLevelGenerator.generate(textureRecord.renderDeviceTexture);

        textureRecord.sourceVersion = texture.version;

        return textureRecord.renderDeviceTexture.view;
    }

    #createRenderDeviceTexture(texture: Texture) {
        const textureFormat = getTextureFormat(texture.colorSpace);

        return this.#renderDevice.createMipmappedTexture(texture.width, texture.height, textureFormat);
    }
}

export { RendererPreparePhaseTextureCache };
