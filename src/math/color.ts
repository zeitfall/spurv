import {
    clamp,
    lerp,
    dampingFactor,
} from './scalar.ts';

/**
 * A color stored as linear red, green, and blue components with the primaries and the white point of sRGB.
 */
class Color {
    r: number;
    g: number;
    b: number;

    /**
     * Creates a color with the given linear components.
     *
     * @param r - The red component.
     * @param g - The green component.
     * @param b - The blue component.
     */
    constructor(r = 0, g = 0, b = 0) {
        this.r = r;
        this.g = g;
        this.b = b;
    }

    /**
     * Computes the relative luminance of this color.
     *
     * @remarks White has a relative luminance of 1.
     */
    get relativeLuminance() {
        return 0.2126 * this.r + 0.7152 * this.g + 0.0722 * this.b;
    }

    // Assignment -------------------------------------------------------------

    /**
     * Sets this color to the given linear components.
     *
     * @param r - The red component.
     * @param g - The green component.
     * @param b - The blue component.
     *
     * @remarks A color encoded in sRGB, as a color picker states it, is assigned through `setFromSRGB` or `setFromHex`.
     */
    set(r: number, g: number, b: number) {
        this.r = r;
        this.g = g;
        this.b = b;

        return this;
    }

    /**
     * Sets this color to black.
     */
    zero() {
        return this.set(0, 0, 0);
    }

    /**
     * Sets this color to the components read from the given array.
     *
     * @param array - The source array.
     * @param arrayOffset - The index of the red component.
     *
     * @remarks An element absent from the array is read as zero.
     */
    setFromArray(array: ArrayLike<number>, arrayOffset = 0) {
        return this.set(
            array[arrayOffset + 0] ?? 0,
            array[arrayOffset + 1] ?? 0,
            array[arrayOffset + 2] ?? 0,
        );
    }

    /**
     * Sets this color to the linear equivalent of the given components encoded in sRGB.
     *
     * @param r - The red component encoded in sRGB.
     * @param g - The green component encoded in sRGB.
     * @param b - The blue component encoded in sRGB.
     *
     * @remarks A negative component yields a negative linear component.
     */
    setFromSRGB(r: number, g: number, b: number) {
        return this.set(decodeSRGBComponent(r), decodeSRGBComponent(g), decodeSRGBComponent(b));
    }

    /**
     * Sets this color to the linear equivalent of the given hexadecimal color encoded in sRGB.
     *
     * @param hex - The integer that holds the red, green, and blue components as sRGB bytes, as in `0xff8800`.
     *
     * @remarks Only the lowest 24 bits of the integer part are read.
     * @remarks A value that is not finite yields black.
     */
    setFromHex(hex: number) {
        const r = (hex >> 16) & 0xff;
        const g = (hex >> 8) & 0xff;
        const b = hex & 0xff;

        return this.setFromSRGB(r / 255, g / 255, b / 255);
    }

    /**
     * Sets this color to the color of a black body at the given temperature, scaled to a relative luminance of 1.
     *
     * @param temperature - The temperature of the black body.
     *
     * @remarks The temperature is in kelvins.
     * @remarks A temperature outside the interval from 1000 to 15000 kelvins is clamped into it.
     * @remarks A component of this color may exceed 1.
     */
    setFromTemperature(temperature: number) {
        const t = clamp(temperature, 1000, 15000);
        const t2 = t * t;

        const u = (
            (0.860117757 + 1.54118254e-4 * t + 1.28641212e-7 * t2) /
            (1 + 8.42420235e-4 * t + 7.08145163e-7 * t2)
        );

        const v = (
            (0.317398726 + 4.22806245e-5 * t + 4.20481691e-8 * t2) /
            (1 - 2.89741816e-5 * t + 1.61456053e-7 * t2)
        );

        const d = 1 / (2 * u - 8 * v + 4);
        const x = 3 * u * d;
        const y = 2 * v * d;
        const z = 1 - x - y;

        const r = Math.max(3.2406 * x - 1.5372 * y - 0.4986 * z, 0);
        const g = Math.max(-0.9689 * x + 1.8758 * y + 0.0415 * z, 0);
        const b = Math.max(0.0557 * x - 0.2040 * y + 1.0570 * z, 0);

        this.set(r, g, b);

        return this.scale(1 / this.relativeLuminance);
    }

    /**
     * Sets this color to the components of the given color.
     *
     * @param color - The source color.
     */
    copy(color: Color) {
        return this.set(color.r, color.g, color.b);
    }

    /**
     * Creates a copy of this color.
     */
    clone() {
        return new Color(this.r, this.g, this.b);
    }

    // Arithmetic -------------------------------------------------------------

    /**
     * Sets this color to the sum of itself and the given color.
     *
     * @param color - The addend.
     */
    add(color: Color) {
        return this.set(this.r + color.r, this.g + color.g, this.b + color.b);
    }

    /**
     * Sets this color to the difference of itself and the given color.
     *
     * @param color - The subtrahend.
     */
    subtract(color: Color) {
        return this.set(this.r - color.r, this.g - color.g, this.b - color.b);
    }

    /**
     * Sets this color to the component-wise product of itself and the given color.
     *
     * @param color - The multiplier.
     */
    multiply(color: Color) {
        return this.set(this.r * color.r, this.g * color.g, this.b * color.b);
    }

    /**
     * Sets this color to the product of itself and the given scalar.
     *
     * @param factor - The scalar multiplier.
     */
    scale(factor: number) {
        return this.set(factor * this.r, factor * this.g, factor * this.b);
    }

    /**
     * Sets this color to the component-wise clamp of itself between the given bounds.
     *
     * @param min - The lower bounds.
     * @param max - The upper bounds.
     *
     * @remarks A lower bound greater than the upper bound yields the upper bound.
     */
    clamp(min: Color, max: Color) {
        return this.set(
            clamp(this.r, min.r, max.r),
            clamp(this.g, min.g, max.g),
            clamp(this.b, min.b, max.b),
        );
    }

    // Interpolation ----------------------------------------------------------

    /**
     * Sets this color to the linear interpolation between itself and the given color.
     *
     * @param color - The end color.
     * @param factor - The interpolation factor.
     */
    lerp(color: Color, factor: number) {
        return this.set(
            lerp(this.r, color.r, factor),
            lerp(this.g, color.g, factor),
            lerp(this.b, color.b, factor),
        );
    }

    /**
     * Sets this color to the exponential damping of itself toward the given color over the given duration.
     *
     * @param color - The target color.
     * @param rate - The rate of the damping.
     * @param deltaTime - The duration.
     *
     * @remarks The rate is per second, and the duration is in seconds.
     */
    damp(color: Color, rate: number, deltaTime: number) {
        return this.lerp(color, dampingFactor(rate, deltaTime));
    }

    // Comparison -------------------------------------------------------------

    /**
     * Determines whether this color equals the given color within the given tolerance.
     *
     * @param color - The compared color.
     * @param tolerance - The maximum absolute difference per component.
     */
    equals(color: Color, tolerance = 0) {
        return (
            Math.abs(this.r - color.r) <= tolerance &&
            Math.abs(this.g - color.g) <= tolerance &&
            Math.abs(this.b - color.b) <= tolerance
        );
    }

    /**
     * Determines whether this color differs from the given color beyond the given tolerance.
     *
     * @param color - The compared color.
     * @param tolerance - The maximum absolute difference per component.
     */
    notEquals(color: Color, tolerance = 0) {
        return this.equals(color, tolerance) === false;
    }

    // Conversion -------------------------------------------------------------

    /**
     * Writes the components of this color into the given array.
     *
     * @param array - The destination array.
     * @param arrayOffset - The index of the red component.
     *
     * @returns The given array.
     */
    writeToArray(array: ArrayLike<number>, arrayOffset = 0) {
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 0] = this.r;
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 1] = this.g;
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 2] = this.b;

        return array;
    }
}

function decodeSRGBComponent(component: number) {
    if (component <= 0.04045) {
        return component / 12.92;
    }

    return Math.pow((component + 0.055) / 1.055, 2.4);
}

export { Color };
