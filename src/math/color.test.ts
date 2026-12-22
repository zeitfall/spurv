import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from './color.ts';

import { assertClose, assertArrayClose } from '../testing/index.ts';

describe('Color', () => {
    describe('constructor()', () => {
        it('assigns the components', () => {
            const color = new Color(0.25, 0.5, 2);

            assert.deepEqual(color.writeToArray([]), [0.25, 0.5, 2]);
        });

        it('creates black by default', () => {
            const color = new Color();

            assert.deepEqual(color.writeToArray([]), [0, 0, 0]);
        });
    });

    describe('relativeLuminance', () => {
        it('returns 1 for white', () => {
            const color = new Color(1, 1, 1);

            assertClose(color.relativeLuminance, 1);
        });

        it('weights red, green, and blue by 0.2126, 0.7152, and 0.0722', () => {
            assertClose(new Color(1, 0, 0).relativeLuminance, 0.2126);
            assertClose(new Color(0, 1, 0).relativeLuminance, 0.7152);
            assertClose(new Color(0, 0, 1).relativeLuminance, 0.0722);
        });

        it('returns zero for black', () => {
            const color = new Color(0, 0, 0);

            assert.equal(color.relativeLuminance, 0);
        });
    });

    describe('set()', () => {
        it('assigns the components', () => {
            const color = new Color(1, 2, 3);

            color.set(0.5, 0, 4);

            assert.deepEqual(color.writeToArray([]), [0.5, 0, 4]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.set(1, 2, 3);

            assert.equal(result, color);
        });
    });

    describe('zero()', () => {
        it('sets the color to black', () => {
            const color = new Color(1, 2, 3);

            color.zero();

            assert.deepEqual(color.writeToArray([]), [0, 0, 0]);
        });

        it('returns this', () => {
            const color = new Color(1, 2, 3);

            const result = color.zero();

            assert.equal(result, color);
        });
    });

    describe('setFromArray()', () => {
        it('reads the components at the given offset', () => {
            const color = new Color();

            color.setFromArray([9, 0.25, 0.5, 0.75], 1);

            assert.deepEqual(color.writeToArray([]), [0.25, 0.5, 0.75]);
        });

        it('reads an element absent from the array as zero', () => {
            const color = new Color(1, 2, 3);

            color.setFromArray([0.5]);

            assert.deepEqual(color.writeToArray([]), [0.5, 0, 0]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.setFromArray([1, 2, 3]);

            assert.equal(result, color);
        });
    });

    describe('setFromSRGB()', () => {
        it('keeps black and white', () => {
            const color = new Color();

            color.setFromSRGB(0, 1, 0);

            assertArrayClose(color.writeToArray([]), [0, 1, 0]);
        });

        it('decodes a component above 0.04045 with the power segment of the transfer function', () => {
            const color = new Color();

            color.setFromSRGB(0.5, 0.25, 0.75);

            assertArrayClose(color.writeToArray([]), [0.21404114048223255, 0.05087608817155679, 0.5225215539683921]);
        });

        it('decodes a component at most 0.04045 with the linear segment of the transfer function', () => {
            const color = new Color();

            color.setFromSRGB(0.04, 0.02, 0);

            assertArrayClose(color.writeToArray([]), [0.0030959752321981426, 0.0015479876160990713, 0]);
        });

        it('decodes a negative component into a negative linear component', () => {
            const color = new Color();

            color.setFromSRGB(-0.5, 0, 0);

            assertArrayClose(color.writeToArray([]), [-0.03869969040247678, 0, 0]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.setFromSRGB(0.5, 0.5, 0.5);

            assert.equal(result, color);
        });
    });

    describe('setFromHex()', () => {
        it('decodes the red, green, and blue bytes from sRGB', () => {
            const color = new Color();

            color.setFromHex(0xff8800);

            assertArrayClose(color.writeToArray([]), [1, 0.24620132670783548, 0]);
        });

        it('sets white for 0xffffff and black for 0x000000', () => {
            const white = new Color().setFromHex(0xffffff);
            const black = new Color(1, 1, 1).setFromHex(0x000000);

            assertArrayClose(white.writeToArray([]), [1, 1, 1]);
            assertArrayClose(black.writeToArray([]), [0, 0, 0]);
        });

        it('reads only the lowest 24 bits of the integer part', () => {
            const color = new Color();

            color.setFromHex(0x1ff8800 + 0.75);

            assertArrayClose(color.writeToArray([]), [1, 0.24620132670783548, 0]);
        });

        it('reads the lowest 24 bits of a negative integer', () => {
            const color = new Color();

            color.setFromHex(-1);

            assertArrayClose(color.writeToArray([]), [1, 1, 1]);
        });

        it('sets black for a value that is not finite', () => {
            const fromNaN = new Color(1, 1, 1).setFromHex(Number.NaN);
            const fromInfinity = new Color(1, 1, 1).setFromHex(Number.POSITIVE_INFINITY);

            assert.deepEqual(fromNaN.writeToArray([]), [0, 0, 0]);
            assert.deepEqual(fromInfinity.writeToArray([]), [0, 0, 0]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.setFromHex(0xff8800);

            assert.equal(result, color);
        });
    });

    describe('setFromTemperature()', () => {
        it('matches the chromaticity of the CIE standard illuminant A at 2856 K', () => {
            const color = new Color();

            color.setFromTemperature(2856);

            const [x, y] = computeChromaticity(color);

            assertClose(x, 0.44757, 5e-4);
            assertClose(y, 0.40745, 5e-4);
        });

        it('produces a relative luminance of 1', () => {
            for (const temperature of [1000, 2700, 6500, 15000]) {
                const color = new Color().setFromTemperature(temperature);

                assertClose(color.relativeLuminance, 1);
            }
        });

        it('produces a component above 1 for a warm color', () => {
            const color = new Color();

            color.setFromTemperature(2700);

            assert.ok(color.r > 1);
        });

        it('clamps a negative component to zero', () => {
            const color = new Color();

            color.setFromTemperature(1000);

            assert.equal(color.b, 0);
        });

        it('clamps a temperature below 1000 K to 1000 K', () => {
            const clamped = new Color().setFromTemperature(500);
            const bound = new Color().setFromTemperature(1000);

            assertArrayClose(clamped.writeToArray([]), bound.writeToArray([]));
        });

        it('clamps a temperature above 15000 K to 15000 K', () => {
            const clamped = new Color().setFromTemperature(40000);
            const bound = new Color().setFromTemperature(15000);

            assertArrayClose(clamped.writeToArray([]), bound.writeToArray([]));
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.setFromTemperature(6500);

            assert.equal(result, color);
        });
    });

    describe('copy()', () => {
        it('copies the components of the given color', () => {
            const color = new Color();

            color.copy(new Color(0.25, 0.5, 2));

            assert.deepEqual(color.writeToArray([]), [0.25, 0.5, 2]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.copy(new Color(1, 2, 3));

            assert.equal(result, color);
        });
    });

    describe('clone()', () => {
        it('creates an independent color with the same components', () => {
            const color = new Color(0.25, 0.5, 2);

            const clone = color.clone();
            color.set(0, 0, 0);

            assert.notEqual(clone, color);
            assert.deepEqual(clone.writeToArray([]), [0.25, 0.5, 2]);
        });
    });

    describe('add()', () => {
        it('adds the components of the given color', () => {
            const color = new Color(0.25, 0.5, 1);

            color.add(new Color(0.5, 0.25, 2));

            assertArrayClose(color.writeToArray([]), [0.75, 0.75, 3]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.add(new Color(1, 2, 3));

            assert.equal(result, color);
        });
    });

    describe('subtract()', () => {
        it('subtracts the components of the given color', () => {
            const color = new Color(0.75, 0.75, 3);

            color.subtract(new Color(0.5, 0.25, 2));

            assertArrayClose(color.writeToArray([]), [0.25, 0.5, 1]);
        });

        it('restores the color that the given color was added to', () => {
            const color = new Color(0.25, 0.5, 1);
            const contribution = new Color(0.5, 0.25, 2);

            color.add(contribution).subtract(contribution);

            assertArrayClose(color.writeToArray([]), [0.25, 0.5, 1]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.subtract(new Color(1, 2, 3));

            assert.equal(result, color);
        });
    });

    describe('multiply()', () => {
        it('multiplies each component by the same component of the given color', () => {
            const color = new Color(0.5, 2, 4);

            color.multiply(new Color(0.5, 0.25, 0));

            assertArrayClose(color.writeToArray([]), [0.25, 0.5, 0]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.multiply(new Color(1, 2, 3));

            assert.equal(result, color);
        });
    });

    describe('scale()', () => {
        it('multiplies every component by the given factor', () => {
            const color = new Color(0.25, 0.5, 2);

            color.scale(4);

            assertArrayClose(color.writeToArray([]), [1, 2, 8]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.scale(2);

            assert.equal(result, color);
        });
    });

    describe('clamp()', () => {
        it('limits each component to its bounds', () => {
            const color = new Color(-1, 0.5, 2);

            color.clamp(new Color(0, 0, 0), new Color(1, 1, 1));

            assert.deepEqual(color.writeToArray([]), [0, 0.5, 1]);
        });

        it('uses the bounds of the same component', () => {
            const color = new Color(5, 5, 5);

            color.clamp(new Color(0, 10, 20), new Color(1, 20, 30));

            assert.deepEqual(color.writeToArray([]), [1, 10, 20]);
        });

        it('yields the upper bound for a lower bound greater than the upper bound', () => {
            const color = new Color(0, 0, 0);

            color.clamp(new Color(2, 2, 2), new Color(1, 1, 1));

            assert.deepEqual(color.writeToArray([]), [1, 1, 1]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.clamp(new Color(0, 0, 0), new Color(1, 1, 1));

            assert.equal(result, color);
        });
    });

    describe('lerp()', () => {
        it('interpolates each component', () => {
            const color = new Color(0, 1, 2);

            color.lerp(new Color(1, 0, 4), 0.25);

            assertArrayClose(color.writeToArray([]), [0.25, 0.75, 2.5]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.lerp(new Color(1, 1, 1), 0.5);

            assert.equal(result, color);
        });
    });

    describe('damp()', () => {
        it('moves halfway to the target over one half-life', () => {
            const color = new Color(0, 1, 2);

            color.damp(new Color(1, 0, 4), Math.LN2, 1);

            assertArrayClose(color.writeToArray([]), [0.5, 0.5, 3]);
        });

        it('leaves the color unchanged over a duration of zero', () => {
            const color = new Color(0.25, 0.5, 0.75);

            color.damp(new Color(1, 1, 1), 5, 0);

            assert.deepEqual(color.writeToArray([]), [0.25, 0.5, 0.75]);
        });

        it('returns this', () => {
            const color = new Color();

            const result = color.damp(new Color(1, 1, 1), 5, 0.5);

            assert.equal(result, color);
        });
    });

    describe('equals()', () => {
        it('returns true for identical components', () => {
            const color = new Color(0.25, 0.5, 2);

            assert.equal(color.equals(new Color(0.25, 0.5, 2)), true);
        });

        it('returns false when any component differs', () => {
            const color = new Color(1, 2, 3);

            assert.equal(color.equals(new Color(1.5, 2, 3)), false);
            assert.equal(color.equals(new Color(1, 2.5, 3)), false);
            assert.equal(color.equals(new Color(1, 2, 3.5)), false);
        });

        it('accepts a difference within the given tolerance', () => {
            const color = new Color(1, 2, 3);

            assert.equal(color.equals(new Color(1.05, 1.95, 3.05), 0.1), true);
        });
    });

    describe('notEquals()', () => {
        it('returns the negation of equals()', () => {
            const color = new Color(1, 2, 3);

            assert.equal(color.notEquals(new Color(1, 2, 3)), false);
            assert.equal(color.notEquals(new Color(1, 2, 4)), true);
            assert.equal(color.notEquals(new Color(1.05, 2, 3), 0.1), false);
        });
    });

    describe('writeToArray()', () => {
        it('writes the components at the given offset', () => {
            const color = new Color(0.25, 0.5, 2);
            const array = [9, 9, 9, 9, 9];

            color.writeToArray(array, 1);

            assert.deepEqual(array, [9, 0.25, 0.5, 2, 9]);
        });

        it('returns the given array', () => {
            const color = new Color(1, 2, 3);
            const array = new Float32Array(3);

            const result = color.writeToArray(array);

            assert.equal(result, array);
        });
    });
});

function computeChromaticity(color: Color) {
    const x = 0.4124 * color.r + 0.3576 * color.g + 0.1805 * color.b;
    const y = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
    const z = 0.0193 * color.r + 0.1192 * color.g + 0.9505 * color.b;
    const sum = x + y + z;

    return [x / sum, y / sum];
}
