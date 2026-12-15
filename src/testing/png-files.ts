import { readFile, writeFile } from 'node:fs/promises';

import {
    crc32,
    deflateSync,
    inflateSync,
} from 'node:zlib';

import type { RGBAImage } from './types.ts';

const PNG_SIGNATURE: readonly number[] = Object.freeze([137, 80, 78, 71, 13, 10, 26, 10]);
const PNG_HEADER_LENGTH = 13;
const PNG_BIT_DEPTH = 8;
const PNG_COLOR_TYPE_RGBA = 6;
const PNG_INTERLACE_METHOD_NONE = 0;
const PNG_BYTES_PER_PIXEL = 4;

const CHUNK_LENGTH_SIZE = 4;
const CHUNK_TYPE_SIZE = 4;
const CHUNK_CRC_SIZE = 4;

const FILTER_TYPE_NONE = 0;
const FILTER_TYPE_SUB = 1;
const FILTER_TYPE_UP = 2;
const FILTER_TYPE_AVERAGE = 3;
const FILTER_TYPE_PAETH = 4;

/**
 * Creates the bytes of a PNG file with the pixels of the given image.
 *
 * @param image - The image to encode.
 *
 * @throws RangeError if the number of pixel bytes does not match the width and the height of the image.
 */
function encodePNG(image: RGBAImage) {
    const imageRowLength = PNG_BYTES_PER_PIXEL * image.width;

    if (image.pixels.length !== imageRowLength * image.height) {
        throw new RangeError(
            `encodePNG: expected ${imageRowLength * image.height} pixel bytes, received ${image.pixels.length}.`,
        );
    }

    const scanlineLength = imageRowLength + 1;
    const scanlines = new Uint8Array(scanlineLength * image.height);

    for (let rowIndex = 0; rowIndex < image.height; rowIndex++) {
        const rowStart = rowIndex * imageRowLength;
        const scanlineStart = rowIndex * scanlineLength;

        scanlines[scanlineStart] = FILTER_TYPE_NONE;
        scanlines.set(image.pixels.subarray(rowStart, rowStart + imageRowLength), scanlineStart + 1);
    }

    const header = new Uint8Array(PNG_HEADER_LENGTH);
    const headerView = new DataView(header.buffer);

    headerView.setUint32(0, image.width);
    headerView.setUint32(4, image.height);
    header[8] = PNG_BIT_DEPTH;
    header[9] = PNG_COLOR_TYPE_RGBA;

    return Buffer.concat([
        Uint8Array.from(PNG_SIGNATURE),
        encodeChunk('IHDR', header),
        encodeChunk('IDAT', deflateSync(scanlines)),
        encodeChunk('IEND', new Uint8Array(0)),
    ]);
}

function encodeChunk(chunkType: string, chunkData: Uint8Array) {
    const chunkDataStart = CHUNK_LENGTH_SIZE + CHUNK_TYPE_SIZE;
    const chunkDataEnd = chunkDataStart + chunkData.length;

    const chunk = new Uint8Array(chunkDataEnd + CHUNK_CRC_SIZE);
    const chunkView = new DataView(chunk.buffer);

    chunkView.setUint32(0, chunkData.length);
    chunk.set(Buffer.from(chunkType, 'latin1'), CHUNK_LENGTH_SIZE);
    chunk.set(chunkData, chunkDataStart);
    chunkView.setUint32(chunkDataEnd, crc32(chunk.subarray(CHUNK_LENGTH_SIZE, chunkDataEnd)));

    return chunk;
}

/**
 * Creates an image with the pixels of the given bytes of a PNG file.
 *
 * @param bytes - The bytes of a PNG file with 8-bit RGBA pixels and without interlacing.
 *
 * @throws Error if the bytes lack the PNG signature or the IHDR chunk, if a chunk fails its checksum, if the pixels
 * are not 8-bit RGBA, if the image is interlaced, if the length of the image data does not match the size, or if a
 * row uses an unknown filter type.
 */
function decodePNG(bytes: Uint8Array) {
    const signatureMatches = PNG_SIGNATURE.every((signatureByte, i) => bytes[i] === signatureByte);

    if (signatureMatches === false) {
        throw new Error('decodePNG: expected the PNG signature, received other bytes.');
    }

    const bytesView = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    const image: RGBAImage = { width: 0, height: 0, pixels: new Uint8Array(0) };
    const imageDataChunks: Uint8Array[] = [];

    let headerFound = false;
    let chunkStart = PNG_SIGNATURE.length;

    while (chunkStart < bytes.length) {
        const chunkLength = bytesView.getUint32(chunkStart);
        const chunkTypeStart = chunkStart + CHUNK_LENGTH_SIZE;
        const chunkDataStart = chunkTypeStart + CHUNK_TYPE_SIZE;
        const chunkDataEnd = chunkDataStart + chunkLength;
        const chunkType = Buffer.from(bytes.subarray(chunkTypeStart, chunkDataStart)).toString('latin1');
        const chunkData = bytes.subarray(chunkDataStart, chunkDataEnd);
        const chunkCRC = bytesView.getUint32(chunkDataEnd);

        if (crc32(bytes.subarray(chunkTypeStart, chunkDataEnd)) !== chunkCRC) {
            throw new Error(`decodePNG: expected a valid checksum of the chunk ${chunkType}, received a mismatch.`);
        }

        if (chunkType === 'IHDR') {
            decodeHeader(chunkData, image);

            headerFound = true;
        }
        else if (chunkType === 'IDAT') {
            imageDataChunks.push(chunkData);
        }
        else if (chunkType === 'IEND') {
            break;
        }

        chunkStart = chunkDataEnd + CHUNK_CRC_SIZE;
    }

    if (headerFound === false) {
        throw new Error('decodePNG: expected an IHDR chunk, received none.');
    }

    const scanlines = inflateSync(Buffer.concat(imageDataChunks));
    const scanlinesLength = (PNG_BYTES_PER_PIXEL * image.width + 1) * image.height;

    if (scanlines.length !== scanlinesLength) {
        throw new Error(`decodePNG: expected ${scanlinesLength} bytes of image data, received ${scanlines.length}.`);
    }

    image.pixels = reconstructPixels(scanlines, image.width, image.height);

    return image;
}

function decodeHeader(header: Uint8Array, image: RGBAImage) {
    const headerView = new DataView(header.buffer, header.byteOffset, header.byteLength);

    const bitDepth = header[8];
    const colorType = header[9];
    const interlaceMethod = header[12];

    if (bitDepth !== PNG_BIT_DEPTH || colorType !== PNG_COLOR_TYPE_RGBA) {
        throw new Error(
            `decodeHeader: expected 8-bit RGBA pixels, received bit depth ${bitDepth}, color type ${colorType}.`,
        );
    }

    if (interlaceMethod !== PNG_INTERLACE_METHOD_NONE) {
        throw new Error(`decodeHeader: expected no interlacing, received the interlace method ${interlaceMethod}.`);
    }

    image.width = headerView.getUint32(0);
    image.height = headerView.getUint32(4);
}

function reconstructPixels(scanlines: Uint8Array, imageWidth: number, imageHeight: number) {
    const imageRowLength = PNG_BYTES_PER_PIXEL * imageWidth;
    const scanlineLength = imageRowLength + 1;

    const pixels = new Uint8Array(imageRowLength * imageHeight);

    let previousRow = new Uint8Array(imageRowLength);

    for (let rowIndex = 0; rowIndex < imageHeight; rowIndex++) {
        const scanlineStart = rowIndex * scanlineLength;
        const filterType = scanlines[scanlineStart];
        const filteredRow = scanlines.subarray(scanlineStart + 1, scanlineStart + scanlineLength);

        const rowStart = rowIndex * imageRowLength;
        const row = pixels.subarray(rowStart, rowStart + imageRowLength);

        for (let i = 0; i < imageRowLength; i++) {
            const left = row[i - PNG_BYTES_PER_PIXEL] ?? 0;
            const up = previousRow[i];
            const upperLeft = previousRow[i - PNG_BYTES_PER_PIXEL] ?? 0;

            row[i] = filteredRow[i] + predictByte(filterType, left, up, upperLeft);
        }

        previousRow = row;
    }

    return pixels;
}

function predictByte(filterType: number, left: number, up: number, upperLeft: number) {
    switch (filterType) {
        case FILTER_TYPE_NONE:
            return 0;

        case FILTER_TYPE_SUB:
            return left;

        case FILTER_TYPE_UP:
            return up;

        case FILTER_TYPE_AVERAGE:
            return Math.floor((left + up) / 2);

        case FILTER_TYPE_PAETH:
            return predictPaeth(left, up, upperLeft);

        default:
            throw new Error(`predictByte: expected a filter type from 0 to 4, received ${filterType}.`);
    }
}

function predictPaeth(left: number, up: number, upperLeft: number) {
    const estimate = left + up - upperLeft;

    const leftDistance = Math.abs(estimate - left);
    const upDistance = Math.abs(estimate - up);
    const upperLeftDistance = Math.abs(estimate - upperLeft);

    if (leftDistance <= upDistance && leftDistance <= upperLeftDistance) {
        return left;
    }

    if (upDistance <= upperLeftDistance) {
        return up;
    }

    return upperLeft;
}

/**
 * Creates an image with the pixels of the PNG file at the given path.
 *
 * @param path - The path of a PNG file with 8-bit RGBA pixels and without interlacing.
 *
 * @throws Error if the file cannot be read or decoded.
 */
async function readPNGFile(path: string) {
    const bytes = await readFile(path);

    return decodePNG(bytes);
}

/**
 * Writes the pixels of the given image into a PNG file at the given path.
 *
 * @param path - The path of the file to write.
 * @param image - The image to encode.
 *
 * @throws RangeError if the number of pixel bytes does not match the width and the height of the image.
 *
 * @remarks An existing file at the path is replaced.
 */
async function writePNGFile(path: string, image: RGBAImage) {
    await writeFile(path, encodePNG(image));
}

export {
    encodePNG,
    decodePNG,
    readPNGFile,
    writePNGFile,
};
