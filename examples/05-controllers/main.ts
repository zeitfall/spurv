import {
    degreesToRadians,
    clamp,
    Scene,
    SceneNode,
    InputSystem,
    InputKeyboardDevice,
    InputMouseDevice,
    InputDeviceType,
    InputKeyboardDeviceKey,
    InputMouseDeviceControl,
    InputAxis3DSource,
    InputControlSource,
    InputNumberScaleModifier,
    InputVector2ScaleModifier,
    InputVector3LimitLengthModifier,
    InputChordTrigger,
    InputPressedTrigger,
    InputMappingContext,
    InputMapping,
    InputAction,
    InputActionValueType,
    Camera,
    PerspectiveProjection,
    Controller,
    ArmControllerBehavior,
    FlyControllerBehavior,
    LookControllerBehavior,
    Geometry,
    VertexAttribute,
    VertexAttributeName,
    VertexFormat,
    NormalMaterial,
    Mesh,
    RenderView,
    Renderer,
} from 'spurv';

const CAMERA_FIELD_OF_VIEW = degreesToRadians(60);
const CAMERA_NEAR_DISTANCE = 0.1;
const CAMERA_FAR_DISTANCE = 128;

const CAMERA_LOOK_ANGLE_PER_PIXEL = 0.005;
const CAMERA_LOOK_DAMPING_RATE = 20;
const CAMERA_PITCH_LIMIT = degreesToRadians(85);

const CAMERA_FLY_DAMPING_RATE = 20;

const CAMERA_ZOOM_PER_PIXEL = 0.005;

// Canvas ---------------------------------------------------------------------

const canvasElement = document.querySelector('canvas') as HTMLCanvasElement;

canvasElement.addEventListener('wheel', (event) => event.preventDefault(), { passive: false });

// Input system ---------------------------------------------------------------

const inputSystem = new InputSystem()
    .addDevice(new InputKeyboardDevice(window))
    .addDevice(new InputMouseDevice(canvasElement));

// Cube -----------------------------------------------------------------------

const cubePositionAttribute = new VertexAttribute([
    0.5, 0.5, 0.5,
    0.5, -0.5, 0.5,
    0.5, -0.5, -0.5,
    0.5, 0.5, -0.5,

    -0.5, 0.5, -0.5,
    -0.5, -0.5, -0.5,
    -0.5, -0.5, 0.5,
    -0.5, 0.5, 0.5,

    -0.5, 0.5, -0.5,
    -0.5, 0.5, 0.5,
    0.5, 0.5, 0.5,
    0.5, 0.5, -0.5,

    -0.5, -0.5, 0.5,
    -0.5, -0.5, -0.5,
    0.5, -0.5, -0.5,
    0.5, -0.5, 0.5,

    -0.5, 0.5, 0.5,
    -0.5, -0.5, 0.5,
    0.5, -0.5, 0.5,
    0.5, 0.5, 0.5,

    0.5, 0.5, -0.5,
    0.5, -0.5, -0.5,
    -0.5, -0.5, -0.5,
    -0.5, 0.5, -0.5,
], VertexFormat.FLOAT32X3);

const cubeNormalAttribute = new VertexAttribute([
    1, 0, 0,
    1, 0, 0,
    1, 0, 0,
    1, 0, 0,

    -1, 0, 0,
    -1, 0, 0,
    -1, 0, 0,
    -1, 0, 0,

    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,

    0, -1, 0,
    0, -1, 0,
    0, -1, 0,
    0, -1, 0,

    0, 0, 1,
    0, 0, 1,
    0, 0, 1,
    0, 0, 1,

    0, 0, -1,
    0, 0, -1,
    0, 0, -1,
    0, 0, -1,
], VertexFormat.FLOAT32X3);

const cubeIndices = new Uint16Array([
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
    8, 9, 10, 8, 10, 11,
    12, 13, 14, 12, 14, 15,
    16, 17, 18, 16, 18, 19,
    20, 21, 22, 20, 22, 23,
]);

const cubeGeometry = new Geometry()
    .setAttribute(VertexAttributeName.POSITION, cubePositionAttribute)
    .setAttribute(VertexAttributeName.NORMAL, cubeNormalAttribute)
    .setIndices(cubeIndices);

const cubeMaterial = new NormalMaterial();

const cubeNode = new SceneNode();

cubeNode.addComponent(new Mesh(cubeGeometry, cubeMaterial));

// Camera ---------------------------------------------------------------------

const camera = new Camera(new PerspectiveProjection(
    CAMERA_FIELD_OF_VIEW,
    CAMERA_NEAR_DISTANCE,
    CAMERA_FAR_DISTANCE,
));

// Drag input -----------------------------------------------------------------

const cameraDragAction = new InputAction(InputActionValueType.BOOLEAN);

const cameraDragSource = new InputControlSource({
    deviceType: InputDeviceType.MOUSE,
    control: InputMouseDeviceControl.LEFT_BUTTON,
});

const cameraDragMapping = new InputMapping(cameraDragAction, cameraDragSource);

// Mode switch input ----------------------------------------------------------

const cameraModeSwitchAction = new InputAction(InputActionValueType.BOOLEAN);
const cameraModeSwitchActionState = inputSystem.getActionState(cameraModeSwitchAction);

const cameraModeSwitchSource = new InputControlSource({
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_M,
});

const cameraModeSwitchMapping = new InputMapping(cameraModeSwitchAction, cameraModeSwitchSource)
    .addTrigger(new InputPressedTrigger());

// Look input -----------------------------------------------------------------

const cameraLookAction = new InputAction(InputActionValueType.VECTOR2);
const cameraLookActionState = inputSystem.getActionState(cameraLookAction);

const cameraLookSource = new InputControlSource({
    deviceType: InputDeviceType.MOUSE,
    control: InputMouseDeviceControl.DELTA,
});

const cameraLookMapping = new InputMapping(cameraLookAction, cameraLookSource)
    .addModifier(new InputVector2ScaleModifier(-CAMERA_LOOK_ANGLE_PER_PIXEL, CAMERA_LOOK_ANGLE_PER_PIXEL))
    .addTrigger(new InputChordTrigger(cameraDragAction));

// Fly input ------------------------------------------------------------------

const cameraFlyAction = new InputAction(InputActionValueType.VECTOR3);
const cameraFlyActionState = inputSystem.getActionState(cameraFlyAction);

const cameraFlySource = new InputAxis3DSource({
    left: [
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.KEY_A },
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.ARROW_LEFT },
    ],
    right: [
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.KEY_D },
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.ARROW_RIGHT },
    ],
    up: [
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.SPACE },
    ],
    down: [
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.SHIFT_LEFT },
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.SHIFT_RIGHT },
    ],
    backward: [
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.KEY_S },
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.ARROW_DOWN },
    ],
    forward: [
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.KEY_W },
        { deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.ARROW_UP },
    ],
});

const cameraFlyMapping = new InputMapping(cameraFlyAction, cameraFlySource)
    .addModifier(new InputVector3LimitLengthModifier(1));

// Zoom input -----------------------------------------------------------------

const cameraZoomAction = new InputAction(InputActionValueType.NUMBER);
const cameraZoomActionState = inputSystem.getActionState(cameraZoomAction);

const cameraZoomSource = new InputControlSource({
    deviceType: InputDeviceType.MOUSE,
    control: InputMouseDeviceControl.WHEEL_Y,
});

const cameraZoomMapping = new InputMapping(cameraZoomAction, cameraZoomSource)
    .addModifier(new InputNumberScaleModifier(CAMERA_ZOOM_PER_PIXEL));

// Mapping contexts -----------------------------------------------------------

const cameraMappingContext = new InputMappingContext()
    .addMapping(cameraDragMapping)
    .addMapping(cameraModeSwitchMapping)
    .addMapping(cameraLookMapping);

const cameraOrbitMappingContext = new InputMappingContext()
    .addMapping(cameraZoomMapping);

const cameraFlyMappingContext = new InputMappingContext()
    .addMapping(cameraFlyMapping);

inputSystem
    .addMappingContext(0, cameraMappingContext)
    .addMappingContext(1, cameraOrbitMappingContext);

// Camera controller ----------------------------------------------------------

const cameraLookBehavior = new LookControllerBehavior(cameraLookActionState)
    .setMinPitch(-CAMERA_PITCH_LIMIT)
    .setMaxPitch(CAMERA_PITCH_LIMIT)
    .setDampingRate(CAMERA_LOOK_DAMPING_RATE);

const cameraArmBehavior = new ArmControllerBehavior(cameraZoomActionState);

const cameraFlyBehavior = new FlyControllerBehavior(cameraFlyActionState)
    .setDampingRate(CAMERA_FLY_DAMPING_RATE);

const cameraController = new Controller()
    .addBehavior(0, cameraLookBehavior)
    .addBehavior(1, cameraArmBehavior);

let cameraIsFlying = false;

const cameraNode = new SceneNode();

cameraNode.transform.position.set(0, 0, 4);
cameraNode.addComponent(camera).addComponent(cameraController);

// Scene ----------------------------------------------------------------------

const scene = new Scene();

scene.root
    .addChild(cameraNode)
    .addChild(cubeNode);

// Renderer -------------------------------------------------------------------

const renderView = new RenderView(scene, camera);

const renderer = await Renderer.create(canvasElement);

const canvasResizeObserver = new ResizeObserver((entries) => {
    const maxCanvasSizePerDimension = renderer.maxCanvasSizePerDimension;

    const { contentBoxSize, devicePixelContentBoxSize } = entries[0];

    let canvasWidth;
    let canvasHeight;

    if (devicePixelContentBoxSize) {
        canvasWidth = devicePixelContentBoxSize[0].inlineSize;
        canvasHeight = devicePixelContentBoxSize[0].blockSize;
    }
    else {
        canvasWidth = devicePixelRatio * contentBoxSize[0].inlineSize;
        canvasHeight = devicePixelRatio * contentBoxSize[0].blockSize;
    }

    canvasElement.width = clamp(canvasWidth, 1, maxCanvasSizePerDimension);
    canvasElement.height = clamp(canvasHeight, 1, maxCanvasSizePerDimension);
});

canvasResizeObserver.observe(canvasElement);

// Frame ----------------------------------------------------------------------

requestAnimationFrame(renderFrame);

function renderFrame(elapsedTime: number) {
    const elapsedTimeInSeconds = elapsedTime / 1000;

    inputSystem.update();

    if (cameraModeSwitchActionState.value) {
        switchCameraMode();
    }

    scene.update(elapsedTimeInSeconds);

    renderer.render(renderView);

    requestAnimationFrame(renderFrame);
}

// Camera mode switch ---------------------------------------------------------

function switchCameraMode() {
    if (cameraIsFlying) {
        switchCameraToOrbit();
    }
    else {
        switchCameraToFly();
    }
}

function switchCameraToOrbit() {
    cameraArmBehavior.focus
        .set(0, 0, -cameraArmBehavior.distance)
        .rotate(cameraNode.transform.rotation)
        .add(cameraNode.transform.position);

    inputSystem
        .removeMappingContext(cameraFlyMappingContext)
        .addMappingContext(1, cameraOrbitMappingContext);

    cameraController
        .removeBehavior(cameraFlyBehavior)
        .addBehavior(1, cameraArmBehavior);

    cameraIsFlying = false;
}

function switchCameraToFly() {
    inputSystem
        .removeMappingContext(cameraOrbitMappingContext)
        .addMappingContext(1, cameraFlyMappingContext);

    cameraController
        .removeBehavior(cameraArmBehavior)
        .addBehavior(1, cameraFlyBehavior);

    cameraIsFlying = true;
}
