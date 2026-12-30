import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TextureSampler } from './texture-sampler.ts';
import { TextureAddressMode } from './texture-address-mode.ts';
import { TextureFilterMode } from './texture-filter-mode.ts';

const INVALID_ADDRESS_MODES = Object.freeze(['REPEAT', 'clamp', 'linear', '', 0, null, undefined]);
const INVALID_FILTER_MODES = Object.freeze(['LINEAR', 'cubic', 'repeat', '', 0, null, undefined]);
const INVALID_ANISOTROPIES = Object.freeze([0, -1, 0.5, 1.5, -Infinity, Infinity, NaN]);

describe('TextureSampler', () => {
    describe('constructor()', () => {
        it('creates a sampler with the address mode REPEAT along both axes', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.addressModeU, TextureAddressMode.REPEAT);
            assert.equal(sampler.addressModeV, TextureAddressMode.REPEAT);
        });

        it('creates a sampler with the filter mode LINEAR for every filter', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.magFilter, TextureFilterMode.LINEAR);
            assert.equal(sampler.minFilter, TextureFilterMode.LINEAR);
            assert.equal(sampler.mipmapFilter, TextureFilterMode.LINEAR);
        });

        it('creates a sampler with a largest anisotropy of 1', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.maxAnisotropy, 1);
        });
    });

    describe('addressModeU', () => {
        it('throws on assignment', () => {
            const sampler = new TextureSampler();

            assert.throws(() => Object.assign(sampler, { addressModeU: TextureAddressMode.CLAMP_TO_EDGE }), TypeError);
        });
    });

    describe('addressModeV', () => {
        it('throws on assignment', () => {
            const sampler = new TextureSampler();

            assert.throws(() => Object.assign(sampler, { addressModeV: TextureAddressMode.CLAMP_TO_EDGE }), TypeError);
        });
    });

    describe('magFilter', () => {
        it('throws on assignment', () => {
            const sampler = new TextureSampler();

            assert.throws(() => Object.assign(sampler, { magFilter: TextureFilterMode.NEAREST }), TypeError);
        });
    });

    describe('minFilter', () => {
        it('throws on assignment', () => {
            const sampler = new TextureSampler();

            assert.throws(() => Object.assign(sampler, { minFilter: TextureFilterMode.NEAREST }), TypeError);
        });
    });

    describe('mipmapFilter', () => {
        it('throws on assignment', () => {
            const sampler = new TextureSampler();

            assert.throws(() => Object.assign(sampler, { mipmapFilter: TextureFilterMode.NEAREST }), TypeError);
        });
    });

    describe('maxAnisotropy', () => {
        it('throws on assignment', () => {
            const sampler = new TextureSampler();

            assert.throws(() => Object.assign(sampler, { maxAnisotropy: 4 }), TypeError);
        });
    });

    describe('version', () => {
        it('starts at zero', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.version, 0);
        });

        it('throws on assignment', () => {
            const sampler = new TextureSampler();

            assert.throws(() => Object.assign(sampler, { version: 1 }), TypeError);
        });
    });

    describe('setAddressModeU()', () => {
        it('assigns each address mode', () => {
            const sampler = new TextureSampler();

            for (const addressMode of [
                TextureAddressMode.CLAMP_TO_EDGE,
                TextureAddressMode.REPEAT,
                TextureAddressMode.MIRROR_REPEAT,
            ]) {
                sampler.setAddressModeU(addressMode);

                assert.equal(sampler.addressModeU, addressMode);
            }
        });

        it('leaves the address mode along the V axis unchanged', () => {
            const sampler = new TextureSampler();

            sampler.setAddressModeU(TextureAddressMode.CLAMP_TO_EDGE);

            assert.equal(sampler.addressModeV, TextureAddressMode.REPEAT);
        });

        it('increases the version by one', () => {
            const sampler = new TextureSampler();

            sampler.setAddressModeU(TextureAddressMode.CLAMP_TO_EDGE);

            assert.equal(sampler.version, 1);
        });

        it('returns this texture sampler', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.setAddressModeU(TextureAddressMode.CLAMP_TO_EDGE), sampler);
        });

        it('throws for a value that is not a texture address mode', () => {
            const sampler = new TextureSampler();

            for (const addressMode of INVALID_ADDRESS_MODES) {
                // @ts-expect-error TS2345: The argument is deliberately not a texture address mode.
                assert.throws(() => sampler.setAddressModeU(addressMode), {
                    name: 'RangeError',
                    message: /^TextureSampler\.setAddressModeU: /,
                });
            }
        });

        it('keeps the previous address mode and version when it throws', () => {
            const sampler = new TextureSampler().setAddressModeU(TextureAddressMode.CLAMP_TO_EDGE);

            // @ts-expect-error TS2345: The argument is deliberately not a texture address mode.
            assert.throws(() => sampler.setAddressModeU(''), RangeError);

            assert.equal(sampler.addressModeU, TextureAddressMode.CLAMP_TO_EDGE);
            assert.equal(sampler.version, 1);
        });
    });

    describe('setAddressModeV()', () => {
        it('assigns each address mode', () => {
            const sampler = new TextureSampler();

            for (const addressMode of [
                TextureAddressMode.CLAMP_TO_EDGE,
                TextureAddressMode.REPEAT,
                TextureAddressMode.MIRROR_REPEAT,
            ]) {
                sampler.setAddressModeV(addressMode);

                assert.equal(sampler.addressModeV, addressMode);
            }
        });

        it('leaves the address mode along the U axis unchanged', () => {
            const sampler = new TextureSampler();

            sampler.setAddressModeV(TextureAddressMode.CLAMP_TO_EDGE);

            assert.equal(sampler.addressModeU, TextureAddressMode.REPEAT);
        });

        it('increases the version by one', () => {
            const sampler = new TextureSampler();

            sampler.setAddressModeV(TextureAddressMode.CLAMP_TO_EDGE);

            assert.equal(sampler.version, 1);
        });

        it('returns this texture sampler', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.setAddressModeV(TextureAddressMode.CLAMP_TO_EDGE), sampler);
        });

        it('throws for a value that is not a texture address mode', () => {
            const sampler = new TextureSampler();

            for (const addressMode of INVALID_ADDRESS_MODES) {
                // @ts-expect-error TS2345: The argument is deliberately not a texture address mode.
                assert.throws(() => sampler.setAddressModeV(addressMode), {
                    name: 'RangeError',
                    message: /^TextureSampler\.setAddressModeV: /,
                });
            }
        });

        it('keeps the previous address mode and version when it throws', () => {
            const sampler = new TextureSampler().setAddressModeV(TextureAddressMode.CLAMP_TO_EDGE);

            // @ts-expect-error TS2345: The argument is deliberately not a texture address mode.
            assert.throws(() => sampler.setAddressModeV(''), RangeError);

            assert.equal(sampler.addressModeV, TextureAddressMode.CLAMP_TO_EDGE);
            assert.equal(sampler.version, 1);
        });
    });

    describe('setMagFilter()', () => {
        it('assigns each filter mode', () => {
            const sampler = new TextureSampler();

            for (const filterMode of [TextureFilterMode.NEAREST, TextureFilterMode.LINEAR]) {
                sampler.setMagFilter(filterMode);

                assert.equal(sampler.magFilter, filterMode);
            }
        });

        it('leaves the other filters unchanged', () => {
            const sampler = new TextureSampler();

            sampler.setMagFilter(TextureFilterMode.NEAREST);

            assert.equal(sampler.minFilter, TextureFilterMode.LINEAR);
            assert.equal(sampler.mipmapFilter, TextureFilterMode.LINEAR);
        });

        it('increases the version by one', () => {
            const sampler = new TextureSampler();

            sampler.setMagFilter(TextureFilterMode.NEAREST);

            assert.equal(sampler.version, 1);
        });

        it('returns this texture sampler', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.setMagFilter(TextureFilterMode.NEAREST), sampler);
        });

        it('throws for a value that is not a texture filter mode', () => {
            const sampler = new TextureSampler();

            for (const filterMode of INVALID_FILTER_MODES) {
                // @ts-expect-error TS2345: The argument is deliberately not a texture filter mode.
                assert.throws(() => sampler.setMagFilter(filterMode), {
                    name: 'RangeError',
                    message: /^TextureSampler\.setMagFilter: /,
                });
            }
        });

        it('keeps the previous filter mode and version when it throws', () => {
            const sampler = new TextureSampler().setMagFilter(TextureFilterMode.NEAREST);

            // @ts-expect-error TS2345: The argument is deliberately not a texture filter mode.
            assert.throws(() => sampler.setMagFilter(''), RangeError);

            assert.equal(sampler.magFilter, TextureFilterMode.NEAREST);
            assert.equal(sampler.version, 1);
        });
    });

    describe('setMinFilter()', () => {
        it('assigns each filter mode', () => {
            const sampler = new TextureSampler();

            for (const filterMode of [TextureFilterMode.NEAREST, TextureFilterMode.LINEAR]) {
                sampler.setMinFilter(filterMode);

                assert.equal(sampler.minFilter, filterMode);
            }
        });

        it('leaves the other filters unchanged', () => {
            const sampler = new TextureSampler();

            sampler.setMinFilter(TextureFilterMode.NEAREST);

            assert.equal(sampler.magFilter, TextureFilterMode.LINEAR);
            assert.equal(sampler.mipmapFilter, TextureFilterMode.LINEAR);
        });

        it('increases the version by one', () => {
            const sampler = new TextureSampler();

            sampler.setMinFilter(TextureFilterMode.NEAREST);

            assert.equal(sampler.version, 1);
        });

        it('returns this texture sampler', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.setMinFilter(TextureFilterMode.NEAREST), sampler);
        });

        it('throws for a value that is not a texture filter mode', () => {
            const sampler = new TextureSampler();

            for (const filterMode of INVALID_FILTER_MODES) {
                // @ts-expect-error TS2345: The argument is deliberately not a texture filter mode.
                assert.throws(() => sampler.setMinFilter(filterMode), {
                    name: 'RangeError',
                    message: /^TextureSampler\.setMinFilter: /,
                });
            }
        });

        it('keeps the previous filter mode and version when it throws', () => {
            const sampler = new TextureSampler().setMinFilter(TextureFilterMode.NEAREST);

            // @ts-expect-error TS2345: The argument is deliberately not a texture filter mode.
            assert.throws(() => sampler.setMinFilter(''), RangeError);

            assert.equal(sampler.minFilter, TextureFilterMode.NEAREST);
            assert.equal(sampler.version, 1);
        });
    });

    describe('setMipmapFilter()', () => {
        it('assigns each filter mode', () => {
            const sampler = new TextureSampler();

            for (const filterMode of [TextureFilterMode.NEAREST, TextureFilterMode.LINEAR]) {
                sampler.setMipmapFilter(filterMode);

                assert.equal(sampler.mipmapFilter, filterMode);
            }
        });

        it('leaves the other filters unchanged', () => {
            const sampler = new TextureSampler();

            sampler.setMipmapFilter(TextureFilterMode.NEAREST);

            assert.equal(sampler.magFilter, TextureFilterMode.LINEAR);
            assert.equal(sampler.minFilter, TextureFilterMode.LINEAR);
        });

        it('increases the version by one', () => {
            const sampler = new TextureSampler();

            sampler.setMipmapFilter(TextureFilterMode.NEAREST);

            assert.equal(sampler.version, 1);
        });

        it('returns this texture sampler', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.setMipmapFilter(TextureFilterMode.NEAREST), sampler);
        });

        it('throws for a value that is not a texture filter mode', () => {
            const sampler = new TextureSampler();

            for (const filterMode of INVALID_FILTER_MODES) {
                // @ts-expect-error TS2345: The argument is deliberately not a texture filter mode.
                assert.throws(() => sampler.setMipmapFilter(filterMode), {
                    name: 'RangeError',
                    message: /^TextureSampler\.setMipmapFilter: /,
                });
            }
        });

        it('keeps the previous filter mode and version when it throws', () => {
            const sampler = new TextureSampler().setMipmapFilter(TextureFilterMode.NEAREST);

            // @ts-expect-error TS2345: The argument is deliberately not a texture filter mode.
            assert.throws(() => sampler.setMipmapFilter(''), RangeError);

            assert.equal(sampler.mipmapFilter, TextureFilterMode.NEAREST);
            assert.equal(sampler.version, 1);
        });
    });

    describe('setMaxAnisotropy()', () => {
        it('assigns the given largest anisotropy', () => {
            const sampler = new TextureSampler();

            for (const maxAnisotropy of [16, 1]) {
                sampler.setMaxAnisotropy(maxAnisotropy);

                assert.equal(sampler.maxAnisotropy, maxAnisotropy);
            }
        });

        it('accepts an anisotropy greater than 1 when a filter is not LINEAR', () => {
            const sampler = new TextureSampler().setMagFilter(TextureFilterMode.NEAREST);

            sampler.setMaxAnisotropy(4);

            assert.equal(sampler.maxAnisotropy, 4);
            assert.equal(sampler.magFilter, TextureFilterMode.NEAREST);
        });

        it('increases the version by one', () => {
            const sampler = new TextureSampler();

            sampler.setMaxAnisotropy(4);

            assert.equal(sampler.version, 1);
        });

        it('returns this texture sampler', () => {
            const sampler = new TextureSampler();

            assert.equal(sampler.setMaxAnisotropy(4), sampler);
        });

        it('throws for a value that is not an integer of at least 1', () => {
            const sampler = new TextureSampler();

            for (const maxAnisotropy of INVALID_ANISOTROPIES) {
                assert.throws(() => sampler.setMaxAnisotropy(maxAnisotropy), {
                    name: 'RangeError',
                    message: /^TextureSampler\.setMaxAnisotropy: /,
                });
            }
        });

        it('keeps the previous largest anisotropy and version when it throws', () => {
            const sampler = new TextureSampler().setMaxAnisotropy(4);

            assert.throws(() => sampler.setMaxAnisotropy(0), RangeError);

            assert.equal(sampler.maxAnisotropy, 4);
            assert.equal(sampler.version, 1);
        });
    });
});
