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
    createBoxGeometry,
    createPlaneGeometry,
    createSphereGeometry,
    Light,
    AmbientLightSource,
    DirectionalLightSource,
    PointLightSource,
    Texture,
    TextureSampler,
    TextureColorSpace,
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

// Images ---------------------------------------------------------------------

const facadeBaseColorTexture = loadTexture(
    new URL('./images/facade002/base-color.jpg', import.meta.url),
    TextureColorSpace.SRGB,
);

const facadeMetallicRoughnessTexture = loadTexture(
    new URL('./images/facade002/metallic-roughness.jpg', import.meta.url),
    TextureColorSpace.LINEAR,
);

const facadeEmissionTexture = loadTexture(
    new URL('./images/facade002/emission.jpg', import.meta.url),
    TextureColorSpace.SRGB,
);

const metalBaseColorTexture = loadTexture(
    new URL('./images/metal053b/base-color.jpg', import.meta.url),
    TextureColorSpace.SRGB,
);

const metalMetallicRoughnessTexture = loadTexture(
    new URL('./images/metal053b/metallic-roughness.jpg', import.meta.url),
    TextureColorSpace.LINEAR,
);

const paintedMetalBaseColorTexture = loadTexture(
    new URL('./images/painted-metal004/base-color.jpg', import.meta.url),
    TextureColorSpace.SRGB,
);

const paintedMetalMetallicRoughnessTexture = loadTexture(
    new URL('./images/painted-metal004/metallic-roughness.jpg', import.meta.url),
    TextureColorSpace.LINEAR,
);

const tilesBaseColorTexture = loadTexture(
    new URL('./images/tiles012/base-color.jpg', import.meta.url),
    TextureColorSpace.SRGB,
);

const tilesMetallicRoughnessTexture = loadTexture(
    new URL('./images/tiles012/metallic-roughness.jpg', import.meta.url),
    TextureColorSpace.LINEAR,
);

function loadTexture(imageURL: URL, colorSpace: TextureColorSpace) {
    const texture = new Texture(colorSpace);

    loadImageBitmap(imageURL).then((imageBitmap) => texture.setFromImageBitmap(imageBitmap));

    return texture;
}

async function loadImageBitmap(imageURL: URL) {
    const response = await fetch(imageURL);

    if (response.ok === false) {
        throw new Error(`loadImageBitmap: expected the image ${imageURL}, received the status ${response.status}.`);
    }

    const imageBlob = await response.blob();

    return createImageBitmap(imageBlob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}

// Scene ----------------------------------------------------------------------

const CAMERA_FIELD_OF_VIEW = degreesToRadians(60);
const CAMERA_NEAR_DISTANCE = 0.1;
const CAMERA_FAR_DISTANCE = 512;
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

cameraArmBehavior.focus.set(0, 1.5, 0);

const cameraController = new Controller()
    .addBehavior(0, cameraLookBehavior)
    .addBehavior(1, cameraArmBehavior);

const cameraNode = new SceneNode();

cameraNode.transform.position.set(0, 1.5, 7);
cameraNode.transform.rotation.setFromYawPitch(0, degreesToRadians(-3));
cameraNode.addComponent(camera).addComponent(cameraController);

const PLATFORM_HEIGHT = 0.5;

const SPHERE_RADIUS = 1;

const platformGeometry = createBoxGeometry(8.5, PLATFORM_HEIGHT, 3);
const platformMaterial = new StandardMaterial().setRoughness(0.8);

const platformMesh = new Mesh(platformGeometry, platformMaterial);
const platformNode = new SceneNode().addComponent(platformMesh);

platformNode.transform.position.set(0, PLATFORM_HEIGHT / 2, 0);

const spherePositionY = PLATFORM_HEIGHT / 2 + SPHERE_RADIUS;
const sphereGeometry = createSphereGeometry(SPHERE_RADIUS, 64, 32);

const metalMaterial = new StandardMaterial()
    .setBaseColorTexture(metalBaseColorTexture)
    .setMetallicRoughnessTexture(metalMetallicRoughnessTexture)
    .setMetallic(1)
    .setRoughness(1);

metalMaterial.uvTransform.scale.set(2, 1);

const metalSphereMesh = new Mesh(sphereGeometry, metalMaterial);
const metalSphereNode = new SceneNode().addComponent(metalSphereMesh);

metalSphereNode.transform.position.set(-2.75, spherePositionY, 0);

const paintedMetalMaterial = new StandardMaterial()
    .setBaseColorTexture(paintedMetalBaseColorTexture)
    .setMetallicRoughnessTexture(paintedMetalMetallicRoughnessTexture)
    .setMetallic(1)
    .setRoughness(1);

paintedMetalMaterial.uvTransform.scale.set(2, 1);

const paintedMetalSphereMesh = new Mesh(sphereGeometry, paintedMetalMaterial);
const paintedMetalSphereNode = new SceneNode().addComponent(paintedMetalSphereMesh);

paintedMetalSphereNode.transform.position.set(2.75, spherePositionY, 0);

const facadeMaterial = new StandardMaterial()
    .setBaseColorTexture(facadeBaseColorTexture)
    .setMetallicRoughnessTexture(facadeMetallicRoughnessTexture)
    .setEmissionTexture(facadeEmissionTexture)
    .setEmissionLuminance(40)
    .setMetallic(1)
    .setRoughness(1);

facadeMaterial.uvTransform.scale.set(4, 2);

const facadeSphereMesh = new Mesh(sphereGeometry, facadeMaterial);
const facadeSphereNode = new SceneNode().addComponent(facadeSphereMesh);

facadeSphereNode.transform.position.set(0, spherePositionY, 0);

platformNode
    .addChild(metalSphereNode)
    .addChild(paintedMetalSphereNode)
    .addChild(facadeSphereNode);

const tilesTextureSampler = new TextureSampler().setMaxAnisotropy(16);

const planeGeometry = createPlaneGeometry(512, 512);

const planeMaterial = new StandardMaterial()
    .setBaseColorTexture(tilesBaseColorTexture)
    .setBaseColorTextureSampler(tilesTextureSampler)
    .setMetallicRoughnessTexture(tilesMetallicRoughnessTexture)
    .setMetallicRoughnessTextureSampler(tilesTextureSampler)
    .setRoughness(1);

planeMaterial.uvTransform.scale.set(128, 128);

const planeMesh = new Mesh(planeGeometry, planeMaterial);
const planeNode = new SceneNode().addComponent(planeMesh);

const ambientLight = new Light(new AmbientLightSource(4));
const ambientLightNode = new SceneNode().addComponent(ambientLight);

const directionalLight = new Light(new DirectionalLightSource(30));
const directionalLightNode = new SceneNode().addComponent(directionalLight);

directionalLightNode.transform.rotation.setFromYawPitch(degreesToRadians(30), degreesToRadians(-45));

const pointLight = new Light(new PointLightSource(3000).setRange(32));
const pointLightNode = new SceneNode().addComponent(pointLight);
const pointLightOrbitNode = new SceneNode().addChild(pointLightNode);

pointLightNode.transform.position.set(0, 3, 4);

const scene = new Scene();

scene.root
    .addChild(cameraNode)
    .addChild(platformNode)
    .addChild(planeNode)
    .addChild(ambientLightNode)
    .addChild(directionalLightNode)
    .addChild(pointLightOrbitNode);

// Renderer -------------------------------------------------------------------

const renderView = new RenderView(scene, camera);

renderView.clearColor.setFromSRGB(0.5, 0.56, 0.62);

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
