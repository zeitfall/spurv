import { AssertionError } from 'node:assert';
import { existsSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { readPNGFile, writePNGFile } from './png-files.ts';

import type { RGBAImage } from './types.ts';

const GOLDEN_IMAGE_DIRECTORY = join(import.meta.dirname, 'fixtures', 'golden-images');
const TEST_OUTPUT_DIRECTORY = join(import.meta.dirname, '..', '..', 'test-output');
const UPDATE_VARIABLE_NAME = 'UPDATE_GOLDEN_IMAGES';

const CHANNEL_TOLERANCE = 2;
const MAX_MISMATCHED_PIXEL_FRACTION = 0.005;

const BYTES_PER_PIXEL = 4;
const MISMATCH_COLOR: readonly number[] = Object.freeze([255, 0, 0, 255]);
const MATCH_BRIGHTNESS = 0.25;

/**
 * Asserts that the given image matches the golden image with the given name.
 *
 * @param image - The rendered image.
 * @param goldenImageName - The name of the golden image, which consists of the name of the module and the case.
 *
 * @throws AssertionError if the golden image is missing, if its size differs, or if too many pixels differ from it.
 *
 * @remarks A pixel differs when one of its channels differs by more than a small tolerance.
 * @remarks With the environment variable `UPDATE_GOLDEN_IMAGES` set to 1, an image that does not match replaces the
 * golden image or becomes the missing golden image, and an image that matches leaves the golden image unchanged.
 * @remarks On a mismatch, the image is written into `test-output/` at the root of the repository, together with an
 * image of the differences when both images have the same size.
 * @remarks On a match or an update, the images that an earlier mismatch wrote under the given name are removed.
 */
async function assertGoldenImage(image: RGBAImage, goldenImageName: string) {
    const goldenImagePath = join(GOLDEN_IMAGE_DIRECTORY, `${goldenImageName}.png`);
    const goldenImage = await readGoldenImage(goldenImagePath);

    const mismatchMessage = describeMismatch(image, goldenImage, goldenImageName);

    if (mismatchMessage === null) {
        await removeTestOutput(goldenImageName);

        return;
    }

    if (process.env[UPDATE_VARIABLE_NAME] === '1') {
        await mkdir(GOLDEN_IMAGE_DIRECTORY, { recursive: true });
        await writePNGFile(goldenImagePath, image);
        await removeTestOutput(goldenImageName);

        return;
    }

    if (goldenImage !== null && matchesSize(image, goldenImage)) {
        await writeTestOutput(goldenImageName, image, createDifferenceImage(image, goldenImage));
    }
    else {
        await writeTestOutput(goldenImageName, image, null);
    }

    throw new AssertionError({ message: mismatchMessage, operator: 'assertGoldenImage' });
}

async function readGoldenImage(goldenImagePath: string) {
    if (existsSync(goldenImagePath) === false) {
        return null;
    }

    return readPNGFile(goldenImagePath);
}

function describeMismatch(image: RGBAImage, goldenImage: RGBAImage | null, goldenImageName: string) {
    if (goldenImage === null) {
        return `assertGoldenImage: expected the golden image ${goldenImageName}.png, received none.`;
    }

    if (matchesSize(image, goldenImage) === false) {
        return `assertGoldenImage: expected the size ${goldenImage.width} by ${goldenImage.height} of ` +
            `${goldenImageName}.png, received ${image.width} by ${image.height}.`;
    }

    const maxMismatchedPixelCount = Math.floor(MAX_MISMATCHED_PIXEL_FRACTION * image.width * image.height);
    const mismatchedPixelCount = countMismatchedPixels(image, goldenImage);

    if (mismatchedPixelCount <= maxMismatchedPixelCount) {
        return null;
    }

    return `assertGoldenImage: expected at most ${maxMismatchedPixelCount} pixels that differ from ` +
        `${goldenImageName}.png, received ${mismatchedPixelCount}.`;
}

function matchesSize(image: RGBAImage, goldenImage: RGBAImage) {
    return image.width === goldenImage.width && image.height === goldenImage.height;
}

function countMismatchedPixels(image: RGBAImage, goldenImage: RGBAImage) {
    const pixelCount = image.width * image.height;

    let mismatchedPixelCount = 0;

    for (let i = 0; i < pixelCount; i++) {
        if (matchesPixel(image, goldenImage, i) === false) {
            mismatchedPixelCount++;
        }
    }

    return mismatchedPixelCount;
}

function createDifferenceImage(image: RGBAImage, goldenImage: RGBAImage) {
    const pixelCount = image.width * image.height;

    const differenceImage: RGBAImage = {
        width: image.width,
        height: image.height,
        pixels: new Uint8Array(BYTES_PER_PIXEL * pixelCount),
    };

    for (let i = 0; i < pixelCount; i++) {
        const pixelStart = BYTES_PER_PIXEL * i;

        if (matchesPixel(image, goldenImage, i)) {
            const goldenRed = goldenImage.pixels[pixelStart];
            const goldenGreen = goldenImage.pixels[pixelStart + 1];
            const goldenBlue = goldenImage.pixels[pixelStart + 2];
            const goldenBrightness = Math.round(MATCH_BRIGHTNESS * (goldenRed + goldenGreen + goldenBlue) / 3);

            differenceImage.pixels.set([goldenBrightness, goldenBrightness, goldenBrightness, 255], pixelStart);
        }
        else {
            differenceImage.pixels.set(MISMATCH_COLOR, pixelStart);
        }
    }

    return differenceImage;
}

function matchesPixel(image: RGBAImage, goldenImage: RGBAImage, pixelIndex: number) {
    const pixelStart = BYTES_PER_PIXEL * pixelIndex;

    for (let i = pixelStart; i < pixelStart + BYTES_PER_PIXEL; i++) {
        if (Math.abs(image.pixels[i] - goldenImage.pixels[i]) > CHANNEL_TOLERANCE) {
            return false;
        }
    }

    return true;
}

async function writeTestOutput(goldenImageName: string, image: RGBAImage, differenceImage: RGBAImage | null) {
    await removeTestOutput(goldenImageName);
    await mkdir(TEST_OUTPUT_DIRECTORY, { recursive: true });
    await writePNGFile(join(TEST_OUTPUT_DIRECTORY, `${goldenImageName}.png`), image);

    if (differenceImage !== null) {
        await writePNGFile(join(TEST_OUTPUT_DIRECTORY, `${goldenImageName}-difference.png`), differenceImage);
    }
}

async function removeTestOutput(goldenImageName: string) {
    await rm(join(TEST_OUTPUT_DIRECTORY, `${goldenImageName}.png`), { force: true });
    await rm(join(TEST_OUTPUT_DIRECTORY, `${goldenImageName}-difference.png`), { force: true });
}

export { assertGoldenImage };
