import assert, { AssertionError } from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

import {
    afterEach,
    beforeEach,
    describe,
    it,
} from 'node:test';

import { assertGoldenImage } from './assert-golden-image.ts';
import { readPNGFile, writePNGFile } from './png-files.ts';

const GOLDEN_IMAGE_DIRECTORY = join(import.meta.dirname, 'golden-images');
const TEST_OUTPUT_DIRECTORY = join(import.meta.dirname, '..', '..', 'test-output');
const UPDATE_VARIABLE_NAME = 'UPDATE_GOLDEN_IMAGES';

const GOLDEN_IMAGE_NAME = 'testing-assert-golden-image';
const GOLDEN_IMAGE_PATH = join(GOLDEN_IMAGE_DIRECTORY, `${GOLDEN_IMAGE_NAME}.png`);
const RENDERED_IMAGE_PATH = join(TEST_OUTPUT_DIRECTORY, `${GOLDEN_IMAGE_NAME}.png`);
const DIFFERENCE_IMAGE_PATH = join(TEST_OUTPUT_DIRECTORY, `${GOLDEN_IMAGE_NAME}-difference.png`);

const GOLDEN_IMAGE_WIDTH = 20;
const GOLDEN_IMAGE_HEIGHT = 10;
const GOLDEN_IMAGE_PIXEL: readonly number[] = Object.freeze([128, 128, 128, 255]);

function createGoldenImage(width = GOLDEN_IMAGE_WIDTH, height = GOLDEN_IMAGE_HEIGHT) {
    const pixels = new Uint8Array(4 * width * height);

    for (let i = 0; i < width * height; i++) {
        pixels.set(GOLDEN_IMAGE_PIXEL, 4 * i);
    }

    return { width, height, pixels };
}

function createImageWithChangedPixels(changedPixelCount: number, channelChange: number) {
    const image = createGoldenImage();

    for (let i = 0; i < changedPixelCount; i++) {
        image.pixels[4 * i] += channelChange;
    }

    return image;
}

describe('assertGoldenImage()', () => {
    let updateVariableValue: string | null = null;

    beforeEach(async () => {
        updateVariableValue = process.env[UPDATE_VARIABLE_NAME] ?? null;
        Reflect.deleteProperty(process.env, UPDATE_VARIABLE_NAME);

        await mkdir(GOLDEN_IMAGE_DIRECTORY, { recursive: true });
        await writePNGFile(GOLDEN_IMAGE_PATH, createGoldenImage());
    });

    afterEach(async () => {
        if (updateVariableValue !== null) {
            process.env[UPDATE_VARIABLE_NAME] = updateVariableValue;
        }
        else {
            Reflect.deleteProperty(process.env, UPDATE_VARIABLE_NAME);
        }

        await rm(GOLDEN_IMAGE_PATH, { force: true });
        await rm(RENDERED_IMAGE_PATH, { force: true });
        await rm(DIFFERENCE_IMAGE_PATH, { force: true });
    });

    it('accepts an image equal to the golden image', async () => {
        await assert.doesNotReject(assertGoldenImage(createGoldenImage(), GOLDEN_IMAGE_NAME));
    });

    it('accepts channels that differ by at most the tolerance', async () => {
        const image = createGoldenImage();

        for (let i = 0; i < image.pixels.length; i++) {
            image.pixels[i] -= 2;
        }

        await assert.doesNotReject(assertGoldenImage(image, GOLDEN_IMAGE_NAME));
    });

    it('accepts one pixel in two hundred that differs by more than the tolerance', async () => {
        const image = createImageWithChangedPixels(1, 3);

        await assert.doesNotReject(assertGoldenImage(image, GOLDEN_IMAGE_NAME));
        assert.equal(existsSync(RENDERED_IMAGE_PATH), false);
    });

    it('rejects two pixels in two hundred that differ by more than the tolerance', async () => {
        const image = createImageWithChangedPixels(2, 3);

        await assert.rejects(assertGoldenImage(image, GOLDEN_IMAGE_NAME), AssertionError);
    });

    it('writes the image and an image of the differences into test-output on a mismatch', async () => {
        const image = createImageWithChangedPixels(2, 3);

        await assert.rejects(assertGoldenImage(image, GOLDEN_IMAGE_NAME), AssertionError);

        const renderedImage = await readPNGFile(RENDERED_IMAGE_PATH);
        const differenceImage = await readPNGFile(DIFFERENCE_IMAGE_PATH);

        assert.deepEqual([...renderedImage.pixels], [...image.pixels]);
        assert.deepEqual([...differenceImage.pixels.subarray(0, 12)], [
            255, 0, 0, 255,
            255, 0, 0, 255,
            32, 32, 32, 255,
        ]);
    });

    it('rejects an image of another size and writes it into test-output', async () => {
        const image = createGoldenImage(GOLDEN_IMAGE_WIDTH, GOLDEN_IMAGE_HEIGHT + 1);

        await assert.rejects(assertGoldenImage(image, GOLDEN_IMAGE_NAME), AssertionError);

        assert.equal(existsSync(RENDERED_IMAGE_PATH), true);
        assert.equal(existsSync(DIFFERENCE_IMAGE_PATH), false);
    });

    it('removes the images of an earlier mismatch on a match', async () => {
        await assert.rejects(assertGoldenImage(createImageWithChangedPixels(2, 3), GOLDEN_IMAGE_NAME), AssertionError);

        await assertGoldenImage(createGoldenImage(), GOLDEN_IMAGE_NAME);

        assert.equal(existsSync(RENDERED_IMAGE_PATH), false);
        assert.equal(existsSync(DIFFERENCE_IMAGE_PATH), false);
    });

    it('removes the image of the differences of an earlier mismatch when the size differs', async () => {
        const image = createGoldenImage(GOLDEN_IMAGE_WIDTH, GOLDEN_IMAGE_HEIGHT + 1);

        await assert.rejects(assertGoldenImage(createImageWithChangedPixels(2, 3), GOLDEN_IMAGE_NAME), AssertionError);
        await assert.rejects(assertGoldenImage(image, GOLDEN_IMAGE_NAME), AssertionError);

        const renderedImage = await readPNGFile(RENDERED_IMAGE_PATH);

        assert.equal(renderedImage.height, GOLDEN_IMAGE_HEIGHT + 1);
        assert.equal(existsSync(DIFFERENCE_IMAGE_PATH), false);
    });

    it('rejects an image whose golden image is missing', async () => {
        await rm(GOLDEN_IMAGE_PATH);

        await assert.rejects(assertGoldenImage(createGoldenImage(), GOLDEN_IMAGE_NAME), AssertionError);
    });

    it('replaces the golden image without a comparison while UPDATE_GOLDEN_IMAGES is 1', async () => {
        const image = createImageWithChangedPixels(200, 100);

        process.env[UPDATE_VARIABLE_NAME] = '1';

        await assert.doesNotReject(assertGoldenImage(image, GOLDEN_IMAGE_NAME));

        const goldenImage = await readPNGFile(GOLDEN_IMAGE_PATH);

        assert.deepEqual([...goldenImage.pixels], [...image.pixels]);
    });

    it('removes the images of an earlier mismatch while UPDATE_GOLDEN_IMAGES is 1', async () => {
        const image = createImageWithChangedPixels(2, 3);

        await assert.rejects(assertGoldenImage(image, GOLDEN_IMAGE_NAME), AssertionError);

        process.env[UPDATE_VARIABLE_NAME] = '1';

        await assertGoldenImage(image, GOLDEN_IMAGE_NAME);

        assert.equal(existsSync(RENDERED_IMAGE_PATH), false);
        assert.equal(existsSync(DIFFERENCE_IMAGE_PATH), false);
    });
});
