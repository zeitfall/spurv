/**
 * A description of a shader from which the renderer creates its GPU objects.
 */
interface ShaderDescriptor {
    /**
     * The WGSL code of the shader.
     */
    code: string;

    /**
     * The name of the function in the code that runs the vertex stage.
     */
    vertexStageEntryPoint: string;

    /**
     * The name of the function in the code that runs the fragment stage.
     */
    fragmentStageEntryPoint: string;
}

export type { ShaderDescriptor };
