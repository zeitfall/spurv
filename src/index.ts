export {
    Vector2,
    Vector3,
    Quaternion,
    Matrix3,
    Matrix4,
    Color,
    Transform2D,
    Transform3D,
    degreesToRadians,
    radiansToDegrees,
    clamp,
    lerp,
    inverseLerp,
    dampingFactor,
} from './math/index.ts';

export {
    Scene,
    SceneNode,
    SceneComponent,
} from './scene/index.ts';

export {
    InputSystem,
    InputKeyboardDevice,
    InputMouseDevice,
    InputDeviceType,
    InputKeyboardDeviceKey,
    InputMouseDeviceControl,
    InputAxis1DSource,
    InputAxis2DSource,
    InputAxis3DSource,
    InputControlSource,
    InputNumberScaleModifier,
    InputVector2LimitLengthModifier,
    InputVector2ScaleModifier,
    InputVector3LimitLengthModifier,
    InputVector3ScaleModifier,
    InputChordTrigger,
    InputDownTrigger,
    InputPressedTrigger,
    InputTriggerType,
    InputMappingContext,
    InputMapping,
    InputAction,
    InputActionPhase,
    InputActionValueType,
    InputBooleanActionState,
    InputNumberActionState,
    InputVector2ActionState,
    InputVector3ActionState,
    type InputDevice,
    type InputDeviceRecord,
    type InputControlReference,
    type InputAxis1DSourceScheme,
    type InputAxis2DSourceScheme,
    type InputAxis3DSourceScheme,
    type InputSource,
    type InputModifier,
    type InputTrigger,
    type InputMappingSource,
    type InputActionState,
} from './input/index.ts';

export {
    Camera,
    Projection,
    PerspectiveProjection,
} from './cameras/index.ts';

export {
    Controller,
    ControllerBehavior,
    ArmControllerBehavior,
    FlyControllerBehavior,
    LookControllerBehavior,
} from './controllers/index.ts';

export {
    Geometry,
    VertexAttribute,
    createBoxGeometry,
    createPlaneGeometry,
    createSphereGeometry,
    VertexAttributeName,
    VertexFormat,
} from './geometry/index.ts';

export {
    Light,
    LightSource,
    AmbientLightSource,
    DirectionalLightSource,
    PointLightSource,
    SpotLightSource,
    SpotLightHousing,
} from './lights/index.ts';

export {
    Texture,
    TextureSampler,
    TextureAddressMode,
    TextureColorSpace,
    TextureFilterMode,
} from './textures/index.ts';

export type { ShaderDescriptor } from './shaders/index.ts';

export {
    Material,
    NormalMaterial,
    StandardMaterial,
    type MaterialShaderDescriptor,
} from './materials/index.ts';

export { Mesh } from './meshes/index.ts';

export {
    RenderView,
    Renderer,
    ToneMapper,
} from './renderer/index.ts';
