import { Color } from '../math/index.ts';

/**
 * A description of the light that a light emits, extended by one class for each kind of light.
 *
 * @remarks A light rejects a light source whose class the library does not define.
 */
abstract class LightSource {
    #color: Color;

    /**
     * Creates a white light source.
     */
    constructor() {
        this.#color = new Color(1, 1, 1);
    }

    /**
     * The color that filters the light of this light source in each channel.
     *
     * @remarks The amount of light is that of a white light source, so a darker color emits less light and black
     * emits none.
     * @remarks The components are linear and are expected to be non-negative.
     */
    get color() {
        return this.#color;
    }
}

export { LightSource };
