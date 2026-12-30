import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Texture } from './texture.ts';
import { getTextureSource, setTextureSource } from './texture-sources.ts';

describe('getTextureSource()', () => {
    it('returns null for a texture without pixels', () => {
        const texture = new Texture();

        assert.equal(getTextureSource(texture), null);
    });

    it('returns the same source on every call', () => {
        const texture = new Texture().setFromBytes(new Uint8Array(4), 1, 1);

        assert.equal(getTextureSource(texture), getTextureSource(texture));
    });

    it('returns a separate source for each texture', () => {
        const bytes = new Uint8Array(4);
        const textureA = new Texture().setFromBytes(bytes, 1, 1);
        const textureB = new Texture().setFromBytes(bytes, 1, 1);

        assert.notEqual(getTextureSource(textureA), getTextureSource(textureB));
    });
});

describe('setTextureSource()', () => {
    it('records the given source for the given texture', () => {
        const texture = new Texture();
        const source = new Uint8ClampedArray(4);

        setTextureSource(texture, source);

        assert.equal(getTextureSource(texture), source);
    });

    it('replaces the previous source of the given texture', () => {
        const texture = new Texture();
        const source = new Uint8ClampedArray(4);

        setTextureSource(texture, new Uint8ClampedArray(4));
        setTextureSource(texture, source);

        assert.equal(getTextureSource(texture), source);
    });
});
