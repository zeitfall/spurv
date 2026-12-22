import { SceneComponent } from '../scene/index.ts';

import { AmbientLightSource } from './ambient-light-source.ts';
import { DirectionalLightSource } from './directional-light-source.ts';
import { PointLightSource } from './point-light-source.ts';
import { SpotLightSource } from './spot-light-source.ts';

import type { LightSource } from './light-source.ts';

/**
 * A component that lights the scene from its node with a light source.
 *
 * @remarks The light takes its position and its direction from its node and shines along the negative Z axis of the
 * node.
 * @remarks The scale of the node affects no property of the light.
 * @remarks The light reaches the whole scene, wherever its node is.
 */
class Light extends SceneComponent {
    #source: LightSource;

    /**
     * Creates a light with the given light source.
     *
     * @param source - The light source that describes what the light emits.
     *
     * @throws TypeError if the given light source is not an instance of AmbientLightSource, DirectionalLightSource,
     * PointLightSource, or SpotLightSource.
     */
    constructor(source: LightSource) {
        super();

        assertLightSource(source, 'constructor');

        this.#source = source;
    }

    /**
     * The light source that describes what this light emits.
     *
     * @remarks Several lights may hold one light source, so a change of the light source changes all of them.
     */
    get source() {
        return this.#source;
    }

    /**
     * Sets this light to the given light source.
     *
     * @param source - The light source to use.
     *
     * @throws TypeError if the given light source is not an instance of AmbientLightSource, DirectionalLightSource,
     * PointLightSource, or SpotLightSource.
     */
    setSource(source: LightSource) {
        assertLightSource(source, 'setSource');

        this.#source = source;

        return this;
    }
}

function assertLightSource(source: LightSource, caller: string) {
    if (
        source instanceof AmbientLightSource === false &&
        source instanceof DirectionalLightSource === false &&
        source instanceof PointLightSource === false &&
        source instanceof SpotLightSource === false
    ) {
        throw new TypeError(`Light.${caller}: expected an instance of AmbientLightSource, DirectionalLightSource, PointLightSource, or SpotLightSource, received a value of another type.`);
    }
}

export { Light };
