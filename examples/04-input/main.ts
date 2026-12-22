import {
    Vector2,
    Vector3,
    Quaternion,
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
    InputVector2ScaleModifier,
    InputVector3ScaleModifier,
    InputChordTrigger,
    InputMappingContext,
    InputMapping,
    InputAction,
    InputActionValueType,
    Camera,
    PerspectiveProjection,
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

const CAMERA_YAW_AXIS = Object.freeze(new Vector3(0, 1, 0));
const CAMERA_PITCH_AXIS = Object.freeze(new Vector3(1, 0, 0));
const CAMERA_LOOK_ANGLE_PER_PIXEL = 0.005;
const CAMERA_PITCH_LIMIT = degreesToRadians(85);
const CAMERA_MOVEMENT_SPEED = 4;

// Canvas ---------------------------------------------------------------------

const canvasElement = document.querySelector('canvas') as HTMLCanvasElement;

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

// Movement input -------------------------------------------------------------

const cameraMovementAction = new InputAction(InputActionValueType.VECTOR3)
    .addModifier(new InputVector3ScaleModifier(
        CAMERA_MOVEMENT_SPEED,
        CAMERA_MOVEMENT_SPEED,
        CAMERA_MOVEMENT_SPEED,
    ));

const cameraMovementActionState = inputSystem.getActionState(cameraMovementAction);

const cameraMovementSource = new InputAxis3DSource({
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

const cameraMovementMapping = new InputMapping(cameraMovementAction, cameraMovementSource);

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

// Mapping context ------------------------------------------------------------

const cameraMappingContext = new InputMappingContext()
    .addMapping(cameraDragMapping)
    .addMapping(cameraMovementMapping)
    .addMapping(cameraLookMapping);

inputSystem.addMappingContext(0, cameraMappingContext);

// Camera node ----------------------------------------------------------------

const cameraMovementValue = new Vector3();
const cameraLookValue = new Vector2();
const cameraYawRotation = new Quaternion();
const cameraPitchRotation = new Quaternion();

let cameraYaw = 0;
let cameraPitch = 0;

const cameraNode = new SceneNode().addComponent(camera);

cameraNode.transform.position.set(0, 0, 4);

// Scene ----------------------------------------------------------------------

const scene = new Scene();

scene.root.addChild(cameraNode).addChild(cubeNode);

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

let previousElapsedTime = performance.now();

requestAnimationFrame(renderFrame);

function renderFrame(elapsedTime: number) {
    const deltaTime = (elapsedTime - previousElapsedTime) / 1000;

    previousElapsedTime = elapsedTime;

    inputSystem.update();

    cameraLookActionState.copyValueTo(cameraLookValue);
    rotateCamera(cameraLookValue);

    cameraMovementActionState.copyValueTo(cameraMovementValue).scale(deltaTime);
    moveCamera(cameraMovementValue);

    scene.update(elapsedTime / 1000);

    renderer.render(renderView);

    requestAnimationFrame(renderFrame);
}

// Camera motion --------------------------------------------------------------

function rotateCamera(angleDelta: Vector2) {
    cameraYaw += angleDelta.x;
    cameraPitch = clamp(cameraPitch + angleDelta.y, -CAMERA_PITCH_LIMIT, CAMERA_PITCH_LIMIT);

    cameraYawRotation.setFromAxisAngle(CAMERA_YAW_AXIS, cameraYaw);
    cameraPitchRotation.setFromAxisAngle(CAMERA_PITCH_AXIS, cameraPitch);

    cameraNode.transform.rotation
        .copy(cameraYawRotation)
        .multiply(cameraPitchRotation);
}

function moveCamera(movement: Vector3) {
    const cameraYawCosine = Math.cos(cameraYaw);
    const cameraYawSine = Math.sin(cameraYaw);

    movement.set(
        movement.x * cameraYawCosine + movement.z * cameraYawSine,
        movement.y,
        movement.z * cameraYawCosine - movement.x * cameraYawSine,
    );

    cameraNode.transform.position.add(movement);
}
