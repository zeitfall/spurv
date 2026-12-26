import {
    degreesToRadians,
    clamp,
    Scene,
    SceneNode,
    InputSystem,
    InputKeyboardDevice,
    InputMouseDevice,
    InputDeviceType,
    InputMouseDeviceControl,
    InputControlSource,
    InputNumberScaleModifier,
    InputVector2ScaleModifier,
    InputChordTrigger,
    InputMappingContext,
    InputMapping,
    InputAction,
    InputActionValueType,
    Camera,
    PerspectiveProjection,
    Controller,
    ArmControllerBehavior,
    LookControllerBehavior,
    createPlaneGeometry,
    createSphereGeometry,
    Light,
    AmbientLightSource,
    DirectionalLightSource,
    PointLightSource,
    SpotLightSource,
    StandardMaterial,
    Mesh,
    RenderView,
    Renderer,
} from 'spurv';

// Canvas ---------------------------------------------------------------------

const canvasElement = document.querySelector('canvas') as HTMLCanvasElement;

canvasElement.addEventListener('wheel', (event) => event.preventDefault(), { passive: false });

// Input ----------------------------------------------------------------------

const inputSystem = new InputSystem()
    .addDevice(new InputKeyboardDevice(window))
    .addDevice(new InputMouseDevice(canvasElement));

const cameraDragAction = new InputAction(InputActionValueType.BOOLEAN);

const cameraDragSource = new InputControlSource({
    deviceType: InputDeviceType.MOUSE,
    control: InputMouseDeviceControl.LEFT_BUTTON,
});

const cameraDragMapping = new InputMapping(cameraDragAction, cameraDragSource);

const CAMERA_LOOK_ANGLE_PER_PIXEL = 0.005;

const cameraLookAction = new InputAction(InputActionValueType.VECTOR2);
const cameraLookActionState = inputSystem.getActionState(cameraLookAction);

const cameraLookSource = new InputControlSource({
    deviceType: InputDeviceType.MOUSE,
    control: InputMouseDeviceControl.DELTA,
});

const cameraLookMapping = new InputMapping(cameraLookAction, cameraLookSource)
    .addModifier(new InputVector2ScaleModifier(-CAMERA_LOOK_ANGLE_PER_PIXEL, CAMERA_LOOK_ANGLE_PER_PIXEL))
    .addTrigger(new InputChordTrigger(cameraDragAction));

const CAMERA_ZOOM_PER_PIXEL = 0.005;

const cameraZoomAction = new InputAction(InputActionValueType.NUMBER);
const cameraZoomActionState = inputSystem.getActionState(cameraZoomAction);

const cameraZoomSource = new InputControlSource({
    deviceType: InputDeviceType.MOUSE,
    control: InputMouseDeviceControl.WHEEL_Y,
});

const cameraZoomMapping = new InputMapping(cameraZoomAction, cameraZoomSource)
    .addModifier(new InputNumberScaleModifier(CAMERA_ZOOM_PER_PIXEL));

const cameraMappingContext = new InputMappingContext()
    .addMapping(cameraDragMapping)
    .addMapping(cameraLookMapping)
    .addMapping(cameraZoomMapping);

inputSystem.addMappingContext(0, cameraMappingContext);

// Scene ----------------------------------------------------------------------

const CAMERA_FIELD_OF_VIEW = degreesToRadians(60);
const CAMERA_NEAR_DISTANCE = 0.1;
const CAMERA_FAR_DISTANCE = 128;
const CAMERA_LOOK_PITCH_LIMIT = degreesToRadians(85);

const cameraProjection = new PerspectiveProjection(CAMERA_FIELD_OF_VIEW, CAMERA_NEAR_DISTANCE, CAMERA_FAR_DISTANCE);

const camera = new Camera(cameraProjection)
    .setAperture(2)
    .setShutterTime(1 / 50)
    .setSensitivity(1000);

const cameraLookBehavior = new LookControllerBehavior(cameraLookActionState)
    .setMinPitch(-CAMERA_LOOK_PITCH_LIMIT)
    .setMaxPitch(CAMERA_LOOK_PITCH_LIMIT)
    .setDampingRate(20);

const cameraArmBehavior = new ArmControllerBehavior(cameraZoomActionState);

cameraArmBehavior.focus.set(0, 2, 0);

const cameraController = new Controller()
    .addBehavior(0, cameraLookBehavior)
    .addBehavior(1, cameraArmBehavior);

const cameraNode = new SceneNode();

cameraNode.transform.position.set(0, 2, 8);
cameraNode.transform.rotation.setFromYawPitch(0, degreesToRadians(-10));
cameraNode.addComponent(camera).addComponent(cameraController);

const SPHERE_RADIUS = 0.5;

const SPHERE_GRID_ROW_COUNT = 5;
const SPHERE_GRID_COLUMN_COUNT = 5;
const SPHERE_GRID_GAP = 0.125;

const sphereGridStep = 2 * SPHERE_RADIUS + SPHERE_GRID_GAP;
const sphereGridNode = new SceneNode();

const sphereGeometry = createSphereGeometry(SPHERE_RADIUS, 64, 32);

for (let rowIndex = 0; rowIndex < SPHERE_GRID_ROW_COUNT; rowIndex++) {
    for (let columnIndex = 0; columnIndex < SPHERE_GRID_COLUMN_COUNT; columnIndex++) {
        const sphereMaterialRoughness = columnIndex / (SPHERE_GRID_COLUMN_COUNT - 1);
        const sphereMaterialMetallic = rowIndex / (SPHERE_GRID_ROW_COUNT - 1);

        const sphereMaterial = new StandardMaterial()
            .setRoughness(sphereMaterialRoughness)
            .setMetallic(sphereMaterialMetallic);

        sphereMaterial.baseColor.setFromSRGB(0.77, 0.23, 0.27);

        const sphereMesh = new Mesh(sphereGeometry, sphereMaterial);
        const sphereNode = new SceneNode().addComponent(sphereMesh);

        sphereNode.transform.position.set(
            sphereGridStep * (columnIndex - (SPHERE_GRID_COLUMN_COUNT - 1) / 2),
            sphereGridStep * (SPHERE_GRID_ROW_COUNT - 1 - rowIndex),
            0,
        );

        sphereGridNode.addChild(sphereNode);
    }
}

const planeGeometry = createPlaneGeometry(32, 32);
const planeMaterial = new StandardMaterial().setRoughness(0.8);

planeMaterial.baseColor.setFromSRGB(0.7, 0.7, 0.7);

const planeMesh = new Mesh(planeGeometry, planeMaterial);
const planeNode = new SceneNode().addComponent(planeMesh);

planeNode.transform.position.set(0, -SPHERE_RADIUS, 0);

const ambientLight = new Light(new AmbientLightSource(1));
const ambientLightNode = new SceneNode().addComponent(ambientLight);

const directionalLight = new Light(new DirectionalLightSource(5));
const directionalLightNode = new SceneNode().addComponent(directionalLight);

directionalLightNode.transform.rotation.setFromYawPitch(degreesToRadians(30), degreesToRadians(-45));

const pointLight = new Light(new PointLightSource(1200).setRange(24));
const pointLightNode = new SceneNode().addComponent(pointLight);
const pointLightOrbitNode = new SceneNode().addChild(pointLightNode);

pointLightNode.transform.position.set(0, 0.5, 3.5);

const SPOT_LIGHT_LUMINOUS_FLUX = 1500;
const SPOT_LIGHT_RANGE = 24;
const SPOT_LIGHT_INNER_CONE_ANGLE = degreesToRadians(15);
const SPOT_LIGHT_OUTER_CONE_ANGLE = degreesToRadians(25);

const warmSpotLightSource = new SpotLightSource(SPOT_LIGHT_LUMINOUS_FLUX)
    .setRange(SPOT_LIGHT_RANGE)
    .setInnerConeAngle(SPOT_LIGHT_INNER_CONE_ANGLE)
    .setOuterConeAngle(SPOT_LIGHT_OUTER_CONE_ANGLE);

warmSpotLightSource.color.setFromTemperature(3000);

const warmSpotLight = new Light(warmSpotLightSource);
const warmSpotLightNode = new SceneNode().addComponent(warmSpotLight);

warmSpotLightNode.transform.position.set(5, 5, 8);
warmSpotLightNode.transform.rotation.setFromYawPitch(degreesToRadians(35), degreesToRadians(-20));

const coolSpotLightSource = new SpotLightSource(SPOT_LIGHT_LUMINOUS_FLUX)
    .setRange(SPOT_LIGHT_RANGE)
    .setInnerConeAngle(SPOT_LIGHT_INNER_CONE_ANGLE)
    .setOuterConeAngle(SPOT_LIGHT_OUTER_CONE_ANGLE);

coolSpotLightSource.color.setFromTemperature(7000);

const coolSpotLight = new Light(coolSpotLightSource);
const coolSpotLightNode = new SceneNode().addComponent(coolSpotLight);

coolSpotLightNode.transform.position.set(-5, 5, 8);
coolSpotLightNode.transform.rotation.setFromYawPitch(degreesToRadians(-35), degreesToRadians(-20));

const scene = new Scene();

scene.root
    .addChild(cameraNode)
    .addChild(sphereGridNode)
    .addChild(planeNode)
    .addChild(ambientLightNode)
    .addChild(directionalLightNode)
    .addChild(pointLightOrbitNode)
    .addChild(warmSpotLightNode)
    .addChild(coolSpotLightNode);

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

    pointLightOrbitNode.transform.rotation.setFromYawPitch(elapsedTimeInSeconds, 0);

    scene.update(elapsedTimeInSeconds);

    renderer.render(renderView);

    requestAnimationFrame(renderFrame);
}
