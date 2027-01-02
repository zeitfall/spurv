import type { VertexAttributeName } from '../geometry/index.ts';

import type { ShaderDescriptor } from '../shaders/index.ts';

/**
 * A description of the shader of a material from which the renderer creates its GPU objects.
 */
interface MaterialShaderDescriptor extends ShaderDescriptor {
    /**
     * The names of the vertex attributes that the shader requires of a geometry.
     */
    requiredAttributeNames: ReadonlyArray<VertexAttributeName>;

    /**
     * The size of the structure in the code that holds the parameters of a material, or 0 for a shader without
     * parameters.
     *
     * @remarks The size is in bytes and includes the padding at the end of the structure.
     */
    parametersByteSize: number;

    /**
     * The number of textures that the shader samples, or 0 for a shader without textures.
     *
     * @remarks Each texture has a sampler of its own, so each texture occupies two bindings.
     * @remarks The number does not depend on the textures that a material holds.
     */
    sampledTextureCount: number;

    /**
     * Indicates whether the shader reads the lights of a scene.
     */
    requiresLights: boolean;
}

export type { MaterialShaderDescriptor };
