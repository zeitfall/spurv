import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getTextureFormat } from './texture-formats.ts';
import { TextureColorSpace } from './texture-color-space.ts';

describe('getTextureFormat()', () => {
    it('returns the format that the GPU decodes for the color space SRGB', () => {
        assert.equal(getTextureFormat(TextureColorSpace.SRGB), 'rgba8unorm-srgb');
    });

    it('returns the format that the GPU leaves unchanged for the color space LINEAR', () => {
        assert.equal(getTextureFormat(TextureColorSpace.LINEAR), 'rgba8unorm');
    });
});
