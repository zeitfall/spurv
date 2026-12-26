/**
 * The indices of the bind groups that the shaders of all materials share.
 *
 * @remarks The shaders of the tone mappers have a bind group of their own and use none of these indices.
 */
const ShaderBindGroupIndex = Object.freeze({
    CAMERA: 0,
    INSTANCES: 1,
    MATERIAL: 2,
    LIGHTS: 3,
});

type ShaderBindGroupIndex = (typeof ShaderBindGroupIndex)[keyof typeof ShaderBindGroupIndex];

export { ShaderBindGroupIndex };
