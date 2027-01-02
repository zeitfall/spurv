import {
    Matrix3,
    Color,
    Transform2D,
} from '../math/index.ts';

import { VertexAttributeName } from '../geometry/index.ts';

import {
    TextureColorSpace,
    type Texture,
    type TextureSampler,
} from '../textures/index.ts';

import {
    getVertexAttributeShaderLocation,
    CAMERA_SHADER_CODE,
    INSTANCES_SHADER_CODE,
    LIGHTS_SHADER_CODE,
    ShaderBindGroupIndex,
} from '../shaders/index.ts';

import { Material } from './material.ts';
import { setMaterialDriver } from './material-drivers.ts';

import type { MaterialShaderDescriptor } from './types.ts';

/**
 * A physically based material of an opaque surface, such as metal, plastic, or wood.
 */
class StandardMaterial extends Material {
    #baseColor: Color;
    #baseColorTexture: Texture | null;
    #baseColorTextureSampler: TextureSampler | null;

    #metallic: number;
    #roughness: number;
    #metallicRoughnessTexture: Texture | null;
    #metallicRoughnessTextureSampler: TextureSampler | null;

    #reflectance: number;

    #occlusionTexture: Texture | null;
    #occlusionTextureSampler: TextureSampler | null;

    #emissionColor: Color;
    #emissionLuminance: number;
    #emissionTexture: Texture | null;
    #emissionTextureSampler: TextureSampler | null;

    #uvTransform: Transform2D;

    #snapshotBaseColor: Color;
    #snapshotEmissionColor: Color;
    #snapshotUVTransformMatrixVersion: number;

    #version: number;

    /**
     * Creates a white standard material.
     *
     * @remarks A new standard material is a non-metal with a roughness of 0.5 and a reflectance of 0.04.
     * @remarks A new standard material emits no light and holds no texture.
     */
    constructor() {
        super();

        this.#baseColor = new Color(1, 1, 1);
        this.#baseColorTexture = null;
        this.#baseColorTextureSampler = null;

        this.#metallic = 0;
        this.#roughness = 0.5;
        this.#metallicRoughnessTexture = null;
        this.#metallicRoughnessTextureSampler = null;

        this.#reflectance = 0.04;

        this.#occlusionTexture = null;
        this.#occlusionTextureSampler = null;

        this.#emissionColor = new Color(1, 1, 1);
        this.#emissionLuminance = 0;
        this.#emissionTexture = null;
        this.#emissionTextureSampler = null;

        this.#uvTransform = new Transform2D();

        this.#snapshotBaseColor = this.#baseColor.clone();
        this.#snapshotEmissionColor = this.#emissionColor.clone();
        this.#snapshotUVTransformMatrixVersion = this.#uvTransform.matrixVersion;

        this.#version = 0;

        setMaterialDriver(this, {
            updateVersion: () => this.#updateVersion(),
            writeParametersToArray: (array) => this.#writeParametersToArray(array),
            collectTexturesInto: (array) => this.#collectTexturesInto(array),
            collectTextureSamplersInto: (array) => this.#collectTextureSamplersInto(array),
        });
    }

    /**
     * The color of the light that this material scatters as a non-metal or reflects as a metal.
     *
     * @remarks The components are linear and are expected to be between zero and one.
     */
    get baseColor() {
        return this.#baseColor;
    }

    /**
     * The texture that multiplies the base color, or `null` if this material has no such texture.
     *
     * @remarks The alpha channel of the texture has no effect.
     */
    get baseColorTexture() {
        return this.#baseColorTexture;
    }

    /**
     * The sampler of the base color texture, or `null` if the default settings apply.
     */
    get baseColorTextureSampler() {
        return this.#baseColorTextureSampler;
    }

    /**
     * The degree to which this material is a metal, from 0 for a non-metal to 1 for a metal.
     */
    get metallic() {
        return this.#metallic;
    }

    /**
     * The roughness of the surface, from 0 for a smooth surface to 1 for a rough surface.
     *
     * @remarks The roughness is perceptual, so equal steps appear as similar changes of the surface.
     */
    get roughness() {
        return this.#roughness;
    }

    /**
     * The texture that multiplies the metallic value and the roughness, or `null` if this material has no such
     * texture.
     *
     * @remarks The green channel multiplies the roughness. The blue channel multiplies the metallic value.
     */
    get metallicRoughnessTexture() {
        return this.#metallicRoughnessTexture;
    }

    /**
     * The sampler of the metallic-roughness texture, or `null` if the default settings apply.
     */
    get metallicRoughnessTextureSampler() {
        return this.#metallicRoughnessTextureSampler;
    }

    /**
     * The share of light that this material reflects as a non-metal when the light arrives perpendicular to the
     * surface.
     *
     * @remarks A metal ignores the reflectance.
     */
    get reflectance() {
        return this.#reflectance;
    }

    /**
     * The texture that dims the reflection of ambient lights, or `null` if this material has no such texture.
     *
     * @remarks The red channel multiplies the reflection. Other lights ignore the texture.
     */
    get occlusionTexture() {
        return this.#occlusionTexture;
    }

    /**
     * The sampler of the occlusion texture, or `null` if the default settings apply.
     */
    get occlusionTextureSampler() {
        return this.#occlusionTextureSampler;
    }

    /**
     * The color of the light that this material emits.
     *
     * @remarks The components are linear and are expected to be non-negative.
     */
    get emissionColor() {
        return this.#emissionColor;
    }

    /**
     * The luminance of the light that this material emits.
     *
     * @remarks The luminance is in candelas per square meter.
     * @remarks The luminance is that of a white emission color, so a darker color emits less light and black emits
     * none.
     * @remarks The emitted light does not reach other surfaces.
     */
    get emissionLuminance() {
        return this.#emissionLuminance;
    }

    /**
     * The texture that multiplies the emission color, or `null` if this material has no such texture.
     */
    get emissionTexture() {
        return this.#emissionTexture;
    }

    /**
     * The sampler of the emission texture, or `null` if the default settings apply.
     */
    get emissionTextureSampler() {
        return this.#emissionTextureSampler;
    }

    /**
     * The transform of the texture coordinates.
     *
     * @remarks The transform applies to every texture of this material.
     * @remarks The transform changes the texture coordinates and not the image, so a larger scale makes the image
     * smaller.
     * @remarks The rotation is around the upper left corner of the image.
     */
    get uvTransform() {
        return this.#uvTransform;
    }

    /**
     * The shader that draws a surface with this material.
     */
    override get shader() {
        if (
            this.#baseColorTexture !== null ||
            this.#metallicRoughnessTexture !== null ||
            this.#occlusionTexture !== null ||
            this.#emissionTexture !== null
        ) {
            return TEXTURED_STANDARD_MATERIAL_SHADER;
        }

        return UNTEXTURED_STANDARD_MATERIAL_SHADER;
    }

    /**
     * Sets this material to the given base color texture.
     *
     * @param texture - The texture to use, or `null` to remove the texture.
     *
     * @remarks The sampler of the texture remains unchanged.
     * @remarks A geometry without texture coordinates does not suit a material with a texture.
     */
    setBaseColorTexture(texture: Texture | null) {
        this.#baseColorTexture = texture;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given sampler of the base color texture.
     *
     * @param textureSampler - The sampler to use, or `null` to select the default settings.
     */
    setBaseColorTextureSampler(textureSampler: TextureSampler | null) {
        this.#baseColorTextureSampler = textureSampler;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given metallic value.
     *
     * @param metallic - The degree to which the material is a metal.
     *
     * @throws RangeError if the given metallic value is not between zero and one, inclusive.
     */
    setMetallic(metallic: number) {
        assertParameter(metallic, 'setMetallic');

        this.#metallic = metallic;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given roughness.
     *
     * @param roughness - The roughness of the surface.
     *
     * @throws RangeError if the given roughness is not between zero and one, inclusive.
     */
    setRoughness(roughness: number) {
        assertParameter(roughness, 'setRoughness');

        this.#roughness = roughness;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given metallic-roughness texture.
     *
     * @param texture - The texture to use, or `null` to remove the texture.
     *
     * @throws RangeError if the color space of the given texture is `SRGB`.
     *
     * @remarks A metallic value of 1 and a roughness of 1 leave the values of the texture unchanged.
     * @remarks With the default metallic value of 0, the texture cannot describe a metal.
     * @remarks The sampler of the texture remains unchanged.
     * @remarks A geometry without texture coordinates does not suit a material with a texture.
     */
    setMetallicRoughnessTexture(texture: Texture | null) {
        if (texture !== null && texture.colorSpace === TextureColorSpace.SRGB) {
            throw new RangeError('StandardMaterial.setMetallicRoughnessTexture: expected a texture with the color space LINEAR, received the color space SRGB.');
        }

        this.#metallicRoughnessTexture = texture;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given sampler of the metallic-roughness texture.
     *
     * @param textureSampler - The sampler to use, or `null` to select the default settings.
     */
    setMetallicRoughnessTextureSampler(textureSampler: TextureSampler | null) {
        this.#metallicRoughnessTextureSampler = textureSampler;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given reflectance.
     *
     * @param reflectance - The share of light that the material reflects as a non-metal.
     *
     * @throws RangeError if the given reflectance is not between zero and one, inclusive.
     */
    setReflectance(reflectance: number) {
        assertParameter(reflectance, 'setReflectance');

        this.#reflectance = reflectance;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the reflectance of a non-metal with the given index of refraction.
     *
     * @param ior - The index of refraction.
     *
     * @throws RangeError if the given index of refraction is less than one or not finite.
     *
     * @remarks An index of refraction of 1.5, such as that of glass, yields a reflectance of 0.04.
     * @remarks The index of refraction of a metal does not suit this method, because a metal reflects its base color.
     */
    setReflectanceFromIOR(ior: number) {
        if (Number.isFinite(ior) === false || ior < 1) {
            throw new RangeError(`StandardMaterial.setReflectanceFromIOR: expected a finite index of refraction of at least 1, received ${ior}.`);
        }

        this.#reflectance = Math.pow((ior - 1) / (ior + 1), 2);

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given occlusion texture.
     *
     * @param texture - The texture to use, or `null` to remove the texture.
     *
     * @throws RangeError if the color space of the given texture is `SRGB`.
     *
     * @remarks The sampler of the texture remains unchanged.
     * @remarks A geometry without texture coordinates does not suit a material with a texture.
     */
    setOcclusionTexture(texture: Texture | null) {
        if (texture !== null && texture.colorSpace === TextureColorSpace.SRGB) {
            throw new RangeError('StandardMaterial.setOcclusionTexture: expected a texture with the color space LINEAR, received the color space SRGB.');
        }

        this.#occlusionTexture = texture;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given sampler of the occlusion texture.
     *
     * @param textureSampler - The sampler to use, or `null` to select the default settings.
     */
    setOcclusionTextureSampler(textureSampler: TextureSampler | null) {
        this.#occlusionTextureSampler = textureSampler;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given emission luminance.
     *
     * @param luminance - The luminance of the emitted light.
     *
     * @throws RangeError if the given luminance is negative or not finite.
     *
     * @remarks The luminance is in candelas per square meter.
     */
    setEmissionLuminance(luminance: number) {
        if (Number.isFinite(luminance) === false || luminance < 0) {
            throw new RangeError(`StandardMaterial.setEmissionLuminance: expected a non-negative and finite luminance, received ${luminance}.`);
        }

        this.#emissionLuminance = luminance;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given emission texture.
     *
     * @param texture - The texture to use, or `null` to remove the texture.
     *
     * @remarks The sampler of the texture remains unchanged.
     * @remarks A geometry without texture coordinates does not suit a material with a texture.
     */
    setEmissionTexture(texture: Texture | null) {
        this.#emissionTexture = texture;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given sampler of the emission texture.
     *
     * @param textureSampler - The sampler to use, or `null` to select the default settings.
     */
    setEmissionTextureSampler(textureSampler: TextureSampler | null) {
        this.#emissionTextureSampler = textureSampler;

        this.#version++;

        return this;
    }

    #updateVersion() {
        this.#uvTransform.updateMatrix();

        const baseColorHasChanged = this.#baseColor.notEquals(this.#snapshotBaseColor);
        const emissionColorHasChanged = this.#emissionColor.notEquals(this.#snapshotEmissionColor);
        const uvTransformMatrixHasChanged = this.#uvTransform.matrixVersion !== this.#snapshotUVTransformMatrixVersion;

        if (baseColorHasChanged || emissionColorHasChanged || uvTransformMatrixHasChanged) {
            this.#snapshotBaseColor.copy(this.#baseColor);
            this.#snapshotEmissionColor.copy(this.#emissionColor);
            this.#snapshotUVTransformMatrixVersion = this.#uvTransform.matrixVersion;

            this.#version++;
        }

        return this.#version;
    }

    #writeParametersToArray(array: Float32Array) {
        this.#baseColor.writeToArray(array);

        array[3] = this.#metallic;
        array[4] = this.#roughness;

        array[5] = this.#reflectance;

        this.#emissionColor.writeToArray(array, 8);
        array[11] = this.#emissionLuminance;

        this.#uvTransform.copyMatrixTo(_matrix3A);
        array[12] = _matrix3A.elements[0];
        array[13] = _matrix3A.elements[1];
        array[14] = _matrix3A.elements[3];
        array[15] = _matrix3A.elements[4];
        array[16] = _matrix3A.elements[6];
        array[17] = _matrix3A.elements[7];

        return array;
    }

    #collectTexturesInto(array: Array<Texture | null>) {
        array[0] = this.#baseColorTexture;
        array[1] = this.#metallicRoughnessTexture;
        array[2] = this.#occlusionTexture;
        array[3] = this.#emissionTexture;

        return array;
    }

    #collectTextureSamplersInto(array: Array<TextureSampler | null>) {
        array[0] = this.#baseColorTextureSampler;
        array[1] = this.#metallicRoughnessTextureSampler;
        array[2] = this.#occlusionTextureSampler;
        array[3] = this.#emissionTextureSampler;

        return array;
    }
}

function assertParameter(parameter: number, caller: string) {
    if (Number.isNaN(parameter) || parameter < 0 || parameter > 1) {
        throw new RangeError(`StandardMaterial.${caller}: expected a value in [0, 1], received ${parameter}.`);
    }
}

const STANDARD_MATERIAL_PARAMETERS_SHADER_CODE = `
    struct Material {
        baseColor         : vec3f,
        metallic          : f32,
        roughness         : f32,
        reflectance       : f32,
        emissionColor     : vec3f,
        emissionLuminance : f32,
        uvMatrix          : mat3x2f,
    }

    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(0) var<uniform> material : Material;
`;

const STANDARD_MATERIAL_SURFACE_SHADER_CODE = `
    ${LIGHTS_SHADER_CODE}

    const PI            = 3.14159265;
    const MIN_ROUGHNESS = 0.045;

    struct Surface {
        worldPosition : vec3f,
        worldNormal   : vec3f,
        baseColor     : vec3f,
        metallic      : f32,
        roughness     : f32,
        reflectance   : f32,
        occlusion     : f32,
        emission      : vec3f,
    }

    fn computeSurfaceLuminance(surface : Surface, worldViewpoint : vec3f) -> vec3f {
        let v = normalizeSafe(worldViewpoint - surface.worldPosition);
        let n = surface.worldNormal;

        let a            = pow(max(surface.roughness, MIN_ROUGHNESS), 2.0);
        let f0           = mix(vec3f(surface.reflectance), surface.baseColor, surface.metallic);
        let diffuseColor = (1 - surface.metallic) * surface.baseColor;

        var L = surface.occlusion * lightsMetadata.ambientLuminance * (f0 + (1 - surface.reflectance) * diffuseColor);

        for (var i = 0u; i < lightsMetadata.directionalLightCount; i++) {
            let light = directionalLights[i];

            let l = normalize(-light.worldDirection);

            let fr = computeBRDF(v, n, l, a, f0, surface.reflectance, diffuseColor);

            let E = light.color * light.illuminance * saturate(dot(n, l));

            L += fr * E;
        }

        for (var i = 0u; i < lightsMetadata.pointLightCount; i++) {
            let light = pointLights[i];

            let d = max(distance(light.worldPosition, surface.worldPosition), 0.01);
            let l = (light.worldPosition - surface.worldPosition) / d;

            let fr = computeBRDF(v, n, l, a, f0, surface.reflectance, diffuseColor);

            let A = computeDistanceAttenuation(d, light.inverseRange);
            let E = light.color * light.intensity * A * saturate(dot(n, l));

            L += fr * E;
        }

        for (var i = 0u; i < lightsMetadata.spotLightCount; i++) {
            let light = spotLights[i];

            let d = max(distance(light.worldPosition, surface.worldPosition), 0.01);
            let l = (light.worldPosition - surface.worldPosition) / d;

            let fr = computeBRDF(v, n, l, a, f0, surface.reflectance, diffuseColor);

            let cosConeAngle      = dot(-l, light.worldDirection);
            let cosConeDifference = max(light.cosInnerConeAngle - light.cosOuterConeAngle, 0.00001);

            let S = pow(saturate(1.0 - (light.cosInnerConeAngle - cosConeAngle) / cosConeDifference), 2);
            let A = computeDistanceAttenuation(d, light.inverseRange);
            let E = light.color * light.intensity * S * A * saturate(dot(n, l));

            L += fr * E;
        }

        L += surface.emission;

        return L;
    }

    fn computeBRDF(
        v            : vec3f,
        n            : vec3f,
        l            : vec3f,
        a            : f32,
        f0           : vec3f,
        reflectance  : f32,
        diffuseColor : vec3f,
    ) -> vec3f {
        let h = normalizeSafe(v + l);

        let Fd = computeFresnelReflectance(v, h, vec3f(reflectance), vec3f(1.0));
        let fd = (1 - Fd) * diffuseColor / PI;

        let D  = computeMicrofacetDistribution(n, h, a);
        let V  = computeMicrofacetVisibility(v, n, l, a);
        let F  = computeFresnelReflectance(v, h, f0, vec3f(1.0));
        let fs = D * V * F;

        return fd + fs;
    }

    fn computeFresnelReflectance(v : vec3f, h : vec3f, f0 : vec3f, f90 : vec3f) -> vec3f {
        let voh = saturate(dot(v, h));

        return f0 + (f90 - f0) * pow(1.0 - voh, 5.0);
    }

    fn computeMicrofacetDistribution(n : vec3f, h : vec3f, a : f32) -> f32 {
        let noh  = saturate(dot(n, h));
        let noha = noh * a;
        let k    = a / (1.0 - noh * noh + noha * noha);

        return k * k / PI;
    }

    fn computeMicrofacetVisibility(v : vec3f, n : vec3f, l : vec3f, a : f32) -> f32 {
        let a2  = a * a;
        let nov = saturate(dot(n, v));
        let nol = saturate(dot(n, l));

        let GGXV = nol * sqrt((1.0 - a2) * nov * nov + a2);
        let GGXL = nov * sqrt((1.0 - a2) * nol * nol + a2);

        return 0.5 / max(GGXV + GGXL, 0.00001);
    }

    fn computeDistanceAttenuation(d : f32, inverseRange : f32) -> f32 {
        let R = pow(saturate(1.0 - pow(d * inverseRange, 4)), 2);

        return R / (d * d);
    }

    fn normalizeSafe(vector : vec3f) -> vec3f {
        let vectorLength = length(vector);

        if (vectorLength == 0.0) {
            return vec3f(0.0);
        }

        return vector / vectorLength;
    }
`;

const POSITION_LOCATION = getVertexAttributeShaderLocation(VertexAttributeName.POSITION);
const NORMAL_LOCATION = getVertexAttributeShaderLocation(VertexAttributeName.NORMAL);

const UNTEXTURED_STANDARD_MATERIAL_SHADER_CODE = `
    ${CAMERA_SHADER_CODE}

    ${INSTANCES_SHADER_CODE}

    struct VertexStageInput {
        @builtin(instance_index)        instanceIndex : u32,
        @location(${POSITION_LOCATION}) position      : vec3f,
        @location(${NORMAL_LOCATION})   normal        : vec3f,
    }

    struct VertexStageOutput {
        @builtin(position) position      : vec4f,
        @location(0)       worldPosition : vec3f,
        @location(1)       worldNormal   : vec3f,
    }

    @vertex
    fn vertexStage(input : VertexStageInput) -> VertexStageOutput {
        var output : VertexStageOutput;

        let instance            = instances[input.instanceIndex];
        let instanceWorldMatrix = instance.worldMatrix;

        let vertexWorldPosition = instanceWorldMatrix * vec4f(input.position, 1.0);

        output.position      = camera.viewProjectionMatrix * vertexWorldPosition;
        output.worldPosition = vertexWorldPosition.xyz;
        output.worldNormal   = computeWorldNormal(instanceWorldMatrix, input.normal);

        return output;
    }

    ${STANDARD_MATERIAL_PARAMETERS_SHADER_CODE}

    ${STANDARD_MATERIAL_SURFACE_SHADER_CODE}

    const MAX_EXPOSED_LUMINANCE = 65504.0;

    @fragment
    fn fragmentStage(input : VertexStageOutput) -> @location(0) vec4f {
        var surface : Surface;

        surface.worldPosition = input.worldPosition;
        surface.worldNormal   = normalizeSafe(input.worldNormal);
        surface.baseColor     = material.baseColor;
        surface.metallic      = material.metallic;
        surface.roughness     = material.roughness;
        surface.reflectance   = material.reflectance;
        surface.occlusion     = 1.0;
        surface.emission      = material.emissionColor * material.emissionLuminance;

        let surfaceLuminance = computeSurfaceLuminance(surface, camera.worldPosition);

        return vec4f(min(camera.exposure * surfaceLuminance, vec3f(MAX_EXPOSED_LUMINANCE)), 1.0);
    }
`;

const UNTEXTURED_STANDARD_MATERIAL_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: UNTEXTURED_STANDARD_MATERIAL_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION, VertexAttributeName.NORMAL]),
    parametersByteSize: 80,
    sampledTextureCount: 0,
    requiresLights: true,
});

const UV_LOCATION = getVertexAttributeShaderLocation(VertexAttributeName.UV);

const TEXTURED_STANDARD_MATERIAL_SHADER_CODE = `
    ${CAMERA_SHADER_CODE}

    ${STANDARD_MATERIAL_PARAMETERS_SHADER_CODE}

    ${INSTANCES_SHADER_CODE}

    struct VertexStageInput {
        @builtin(instance_index)        instanceIndex : u32,
        @location(${POSITION_LOCATION}) position      : vec3f,
        @location(${NORMAL_LOCATION})   normal        : vec3f,
        @location(${UV_LOCATION})       uv            : vec2f,
    }

    struct VertexStageOutput {
        @builtin(position) position      : vec4f,
        @location(0)       worldPosition : vec3f,
        @location(1)       worldNormal   : vec3f,
        @location(2)       uv            : vec2f,
    }

    @vertex
    fn vertexStage(input : VertexStageInput) -> VertexStageOutput {
        var output : VertexStageOutput;

        let instance            = instances[input.instanceIndex];
        let instanceWorldMatrix = instance.worldMatrix;

        let vertexWorldPosition = instanceWorldMatrix * vec4f(input.position, 1.0);

        output.position      = camera.viewProjectionMatrix * vertexWorldPosition;
        output.worldPosition = vertexWorldPosition.xyz;
        output.worldNormal   = computeWorldNormal(instanceWorldMatrix, input.normal);
        output.uv            = material.uvMatrix * vec3f(input.uv, 1.0);

        return output;
    }

    ${STANDARD_MATERIAL_SURFACE_SHADER_CODE}

    const MAX_EXPOSED_LUMINANCE = 65504.0;

    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(1) var baseColorTexture        : texture_2d<f32>;
    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(2) var baseColorTextureSampler : sampler;

    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(3) var metallicRoughnessTexture        : texture_2d<f32>;
    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(4) var metallicRoughnessTextureSampler : sampler;

    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(5) var occlusionTexture        : texture_2d<f32>;
    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(6) var occlusionTextureSampler : sampler;

    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(7) var emissionTexture        : texture_2d<f32>;
    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(8) var emissionTextureSampler : sampler;

    @fragment
    fn fragmentStage(input : VertexStageOutput) -> @location(0) vec4f {
        let baseColorTextureSample         = textureSample(baseColorTexture, baseColorTextureSampler, input.uv);
        let metallicRoughnessTextureSample = textureSample(metallicRoughnessTexture, metallicRoughnessTextureSampler, input.uv);
        let occlusionTextureSample         = textureSample(occlusionTexture, occlusionTextureSampler, input.uv);
        let emissionTextureSample          = textureSample(emissionTexture, emissionTextureSampler, input.uv);

        var surface : Surface;

        surface.worldPosition = input.worldPosition;
        surface.worldNormal   = normalizeSafe(input.worldNormal);
        surface.baseColor     = material.baseColor * baseColorTextureSample.rgb;
        surface.metallic      = material.metallic * metallicRoughnessTextureSample.b;
        surface.roughness     = material.roughness * metallicRoughnessTextureSample.g;
        surface.reflectance   = material.reflectance;
        surface.occlusion     = occlusionTextureSample.r;
        surface.emission      = material.emissionColor * material.emissionLuminance * emissionTextureSample.rgb;

        let surfaceLuminance = computeSurfaceLuminance(surface, camera.worldPosition);

        return vec4f(min(camera.exposure * surfaceLuminance, vec3f(MAX_EXPOSED_LUMINANCE)), 1.0);
    }
`;

const TEXTURED_STANDARD_MATERIAL_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: TEXTURED_STANDARD_MATERIAL_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([
        VertexAttributeName.POSITION,
        VertexAttributeName.NORMAL,
        VertexAttributeName.UV,
    ]),
    parametersByteSize: 80,
    sampledTextureCount: 4,
    requiresLights: true,
});

const _matrix3A = new Matrix3();

export { StandardMaterial };
