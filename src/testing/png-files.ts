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
const CHUNK_CHECKSUM_SIZE = 4;

const FILTER_TYPE_NONE = 0;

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

    const chunk = new Uint8Array(chunkDataEnd + CHUNK_CHECKSUM_SIZE);
    const chunkView = new DataView(chunk.buffer);

    chunkView.setUint32(0, chunkData.length);
    chunk.set(Buffer.from(chunkType, 'latin1'), CHUNK_LENGTH_SIZE);
    chunk.set(chunkData, chunkDataStart);
    chunkView.setUint32(chunkDataEnd, crc32(chunk.subarray(CHUNK_LENGTH_SIZE, chunkDataEnd)));

    return chunk;
}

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
        const chunkChecksum = bytesView.getUint32(chunkDataEnd);

        if (crc32(bytes.subarray(chunkTypeStart, chunkDataEnd)) !== chunkChecksum) {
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

        chunkStart = chunkDataEnd + CHUNK_CHECKSUM_SIZE;
    }

    if (headerFound === false) {
        throw new Error('decodePNG: expected an IHDR chunk, received none.');
    }

    const imageRowLength = PNG_BYTES_PER_PIXEL * image.width;
    const scanlineLength = imageRowLength + 1;

    const scanlines = inflateSync(Buffer.concat(imageDataChunks));
    const scanlinesLength = scanlineLength * image.height;

    if (scanlines.length !== scanlinesLength) {
        throw new Error(`decodePNG: expected ${scanlinesLength} bytes of image data, received ${scanlines.length}.`);
    }

    image.pixels = new Uint8Array(imageRowLength * image.height);

    for (let rowIndex = 0; rowIndex < image.height; rowIndex++) {
        const scanlineStart = rowIndex * scanlineLength;
        const filterType = scanlines[scanlineStart];
        const row = scanlines.subarray(scanlineStart + 1, scanlineStart + scanlineLength);

        if (filterType !== FILTER_TYPE_NONE) {
            throw new Error(`decodePNG: expected the filter type None in row ${rowIndex}, received ${filterType}.`);
        }

        image.pixels.set(row, rowIndex * imageRowLength);
    }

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

async function readPNGFile(path: string) {
    const bytes = await readFile(path);

    return decodePNG(bytes);
}

async function writePNGFile(path: string, image: RGBAImage) {
    await writeFile(path, encodePNG(image));
}

export {
    encodePNG,
    decodePNG,
    readPNGFile,
    writePNGFile,
};
