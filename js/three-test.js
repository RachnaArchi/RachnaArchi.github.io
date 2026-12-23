import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js"; // used for loading compressed glb files
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Text } from "troika-three-text";
import "../css/three-test.css";

// constants so its easier to tweak later
const CLEAR_COLOUR = 0x0f1118;
const CAM_FOV = 60;
const CAM_NEAR = 0.1;
const CAM_FAR = 2000;

// DEBUG = console logs for camera/model positions
const DEBUG = true;
// ENABLE_ORBIT_CONTROLS = manual camera movement (independent of DEBUG)
const ENABLE_ORBIT_CONTROLS = false;
// lower factor = camera closer to model
const CAM_DISTANCE_FACTOR = 0.06;
const CAM_LEFT_FACTOR = 0.0; // adjust cam rotation on x axis
const CAM_HEIGHT_FACTOR = 0.05; // adjust cam rotation on y axis
const TYPE_INTERVAL_MS = 40; // per-character step for the typewriter reveal
const STAR_COUNT = 200;
const TEXT_FONT_SIZE = 2;
const TEXT_MAX_WIDTH = 40;
const ASSET_BASE = import.meta.env.BASE_URL;
const TEXT_FONT = `${ASSET_BASE}Assets/fonts/Bitcount_Single/static/BitcountSingle_Roman-Regular.ttf`;
const TITLE_FONT = `${ASSET_BASE}Assets/fonts/Bitcount_Single/static/BitcountSingle_Roman-Bold.ttf`;
const TITLE_TEXT = "Rachna Leang";
const TITLE_TEXT_POS = {
    mobilePos: { x: 90, y: 28, z: -10 },
    desktopPos: { x: 159.2, y: 33, z: -10 }
};
const TITLE_FONT_SIZE = 2;
const SCROLL_HINT_TEXT = "scroll down for more!";
const SCROLL_HINT_TEXT_POS = {
    mobilePos: { x: 150, y: 50, z: -40 },
    desktopPos: { x: 270, y: 65, z: -40 }
};
const SCROLL_HINT_FONT_SIZE = 2;
const MOBILE_UI_SCALE = 0.7;
const LINKEDIN_URL = "https://www.linkedin.com/in/rachna-leang-b702952b9/";
const LINKEDIN_TEXTURE_PATH = `${ASSET_BASE}Assets/images/linkedin.png`;
const LINKEDIN_CUBE_POS = {
    mobilePos: { x: 60, y: 0, z: -100 },
    desktopPos: { x: 200, y: 30, z: -1 }
};
const LINKEDIN_CUBE_SIZE = 3;
const LINKEDIN_CUBE_SCALE_MIN = 1.0;
const LINKEDIN_CUBE_SCALE_MAX = 1.5;
const LINKEDIN_CUBE_SCALE_STEP = 0.003;
const LINKEDIN_CUBE_SPIN_X = 0.01;
const LINKEDIN_CUBE_SPIN_Y = 0.005;
const LINKEDIN_CUBE_SPIN_Z = 0.0001;
const LINKEDIN_CUBE_SECTION_INDEX = 1;
const TEXT_REVEAL_DURATION = 1;
const MOBILE_BREAKPOINT = 1080;

// loading screen
const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const SCRAMBLE_NAME = "Rachna Leang";
const SCRAMBLE_INTERVAL = 40;
const LETTER_SCRAMBLE_DURATION = 120;
const POST_LOAD_DELAY = 2000;

const loaderOverlay = document.querySelector("#loader");
const loaderName = document.querySelector("#loader-name");
const loaderBarFill = document.querySelector("#loader-bar-fill");
const letterResolved = new Array(SCRAMBLE_NAME.length).fill(false);
let modelLoaded = false;
let nameRevealComplete = false;
let hideScheduled = false;
let loaderHidden = false;
let initialTextPlayed = false;

function randomChar() {
    return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
}

function renderScrambleName() {
    let output = "";

    for (let i = 0; i < SCRAMBLE_NAME.length; i++) {
        const char = SCRAMBLE_NAME[i];
        if (char === " " || letterResolved[i]) {
            output += char;
        } else {
            output += randomChar();
        }
    }

    loaderName.textContent = output;
}

function scrambleLetter(index) {
    return new Promise((resolve) => {
        if (SCRAMBLE_NAME[index] === " ") {
            letterResolved[index] = true;
            renderScrambleName();
            resolve();
            return;
        }

        const start = performance.now();
        const tick = setInterval(() => {
            renderScrambleName();

            if (performance.now() - start >= LETTER_SCRAMBLE_DURATION) {
                clearInterval(tick);
                letterResolved[index] = true;
                renderScrambleName();
                resolve();
            }
        }, SCRAMBLE_INTERVAL);
    });
}

async function runNameReveal() {
    for (let i = 0; i < SCRAMBLE_NAME.length; i++) {
        await scrambleLetter(i);
    }

    loaderName.textContent = SCRAMBLE_NAME;
    nameRevealComplete = true;
    tryHideLoader();
}

function updateLoaderProgress(pct) {
    loaderBarFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
}

function tryHideLoader() {
    if (!modelLoaded || !nameRevealComplete || hideScheduled) return;

    hideScheduled = true;
    setTimeout(() => {
        updateLoaderProgress(100);
        // same fade as before, now via CSS transition instead of gsap
        loaderOverlay.style.opacity = "0";
        setTimeout(() => {
            loaderOverlay.style.display = "none";
            loaderHidden = true;
            window.scrollTo(0, 0); // always start at the Home section
            playInitialSectionText();
        }, 600);
    }, POST_LOAD_DELAY);
}

function playInitialSectionText() {
    if (!loaderHidden || initialTextPlayed || sectionTexts.length === 0) return;

    initialTextPlayed = true;
    revealTitleText();
    revealScrollHintText();
    revealSectionText(currentIndex);
}

function onModelLoaded() {
    modelLoaded = true;
    updateLoaderProgress(100);
    tryHideLoader();
}

runNameReveal();
updateBodyMobileClass();

// resolved from site base URL (Vite public/Assets)
const MODEL_PATH = `${ASSET_BASE}Assets/3DExport.glb`;

// fixed model positions - scroll down moves right, scroll up moves left
const MODEL_SECTIONS = [
    { mobilePos: { x: 100, y: 0, z: 0 }, desktopPos: { x: 200, y: 0, z: 0 }, label: "Home" },
    { mobilePos: { x: 50, y: 0, z: 0 }, desktopPos: { x: 0, y: 0, z: 0 }, label: "Socials" },
    { mobilePos: { x: 0, y: 0, z: 0 }, desktopPos: { x: -200, y: 0, z: 0 }, label: "Work One" },
    { mobilePos: { x: -50, y: 0, z: 0 }, desktopPos: { x: -400, y: 0, z: 0 }, label: "Work Two" },
    { mobilePos: { x: -100, y: 0, z: 0 }, desktopPos: { x: -600, y: 0, z: 0 }, label: "Work Three" },
];

// page scroll height: one viewport per section
document.querySelector("#scroll-space").style.height = `${MODEL_SECTIONS.length * 100}vh`;

// tweak mobilePos / desktopPos independently per section
const TEXT_SECTIONS = [
    {
        mobilePos: { x: 100, y: 20, z: -100 },
        desktopPos: { x: 150, y: 25, z: -20 },
        text: "Bachelor of Architectural Design @ Griffith University. \nCadet @ Metricon. \nHere to make Queensland cities vibrant and thriving."
    },
    {
        mobilePos: { x: 60, y: 0, z: -100 },
        desktopPos: { x: 150, y: 50, z: -20 },
        text: "Connect with me on Linkedin here."
    },
    {
        mobilePos: { x: 60, y: 0, z: -100 },
        desktopPos: { x: 150, y: 20, z: -20 },
        text: "This bridge is from one of my design courses!"
    },
    {
        mobilePos: { x: 60, y: 0, z: -100 },
        desktopPos: { x: 150, y: 40, z: -20 },
        text: "More to come soon!"
    },
    {
        mobilePos: { x: 60, y: 0, z: -100 },
        desktopPos: { x: 150, y: 30, z: -20 },
        text: "More to come soon!"
    },
];

const canvas = document.querySelector("#bg");
const statusLabel = document.querySelector("#status");

// scene
const scene = new THREE.Scene();

// camera
const camera = new THREE.PerspectiveCamera(
    CAM_FOV,
    window.innerWidth / window.innerHeight,
    CAM_NEAR,
    CAM_FAR
);


// renderer
const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true
});
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(CLEAR_COLOUR);

let controls = undefined;
if (ENABLE_ORBIT_CONTROLS) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.addEventListener("change", () => logCameraPosition("Camera (OrbitControls)"));
}

// lights
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x2a2f45, 0.95);
hemiLight.position.set(0, 30, 0);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
keyLight.position.set(6, 8, 7);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xbfd2ff, 0.55);
fillLight.position.set(-5, 2, -3);
scene.add(fillLight);

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

const lookTarget = new THREE.Vector3();
let modelGroup = null;
let modelLookHeight = 0;
let cameraZ = 5;
let camLeftOffset = 300
let camHeightOffset = 1;
let currentIndex = 0;
let sectionTexts = [];
let titleText = null;
let scrollHintText = null;
let linkedInCube = null;
let linkedInCubeHovered = false;
let linkedInCubeScale = LINKEDIN_CUBE_SCALE_MIN;
let linkedInCubeScaleGrowing = true;
let isMobile = isMobileView();
const stars = [];

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

function isMobileView() {
    return window.innerWidth < MOBILE_BREAKPOINT;
}

function getUIScale() {
    return isMobileView() ? MOBILE_UI_SCALE : 1;
}

function getScaledFontSize(baseSize) {
    return baseSize * getUIScale();
}

function getScaledMaxWidth() {
    return TEXT_MAX_WIDTH * getUIScale();
}

function getModelPos(section) {
    return isMobileView() ? section.mobilePos : section.desktopPos;
}

function getTextPos(section) {
    return isMobileView() ? section.mobilePos : section.desktopPos;
}

function getTitlePos() {
    return isMobileView() ? TITLE_TEXT_POS.mobilePos : TITLE_TEXT_POS.desktopPos;
}

function getScrollHintPos() {
    return isMobileView() ? SCROLL_HINT_TEXT_POS.mobilePos : SCROLL_HINT_TEXT_POS.desktopPos;
}

function getLinkedInCubePos() {
    return isMobileView() ? LINKEDIN_CUBE_POS.mobilePos : LINKEDIN_CUBE_POS.desktopPos;
}

function updateBodyMobileClass() {
    document.body.classList.toggle("is-mobile", isMobileView());
}

function debugLog(...args) {
    if (DEBUG) console.log(...args);
}

function logCameraPosition(context = "Camera") {
    if (!DEBUG) return;

    const { x, y, z } = camera.position;
    debugLog(`${context} position:`, { x, y, z });
}

function logModelPosition(context = "Model") {
    if (!DEBUG || !modelGroup) return;

    const { x, y, z } = modelGroup.position;
    debugLog(`${context} position:`, { x, y, z });
}

function updateStatus() {
    const section = MODEL_SECTIONS[currentIndex];
    statusLabel.textContent = `${section.label} (${currentIndex + 1}/${MODEL_SECTIONS.length})`;
}

function setTextByLength(textMesh, length) {
    const full = textMesh.userData.fullText;
    textMesh.text = full.slice(0, Math.max(0, Math.min(length, full.length)));
    textMesh.sync();
}

function stopTextAnimation(textMesh) {
    if (textMesh.userData.typeInterval) {
        clearInterval(textMesh.userData.typeInterval);
        textMesh.userData.typeInterval = null;
    }
}

function revealTextMesh(textMesh) {
    if (!textMesh) return;

    stopTextAnimation(textMesh);

    const full = textMesh.userData.fullText;
    textMesh.visible = true;
    setTextByLength(textMesh, 0);

    // typewriter reveal, same pattern as the loader name scramble
    const perCharMs = Math.max(TYPE_INTERVAL_MS / 4, (TEXT_REVEAL_DURATION * 1000) / full.length);
    let shown = 0;

    textMesh.userData.typeInterval = setInterval(() => {
        shown++;
        setTextByLength(textMesh, shown);

        if (shown >= full.length) {
            clearInterval(textMesh.userData.typeInterval);
            textMesh.userData.typeInterval = null;
        }
    }, perCharMs);
}

function hideTextMesh(textMesh) {
    if (!textMesh) return;

    stopTextAnimation(textMesh);
    setTextByLength(textMesh, 0);
    textMesh.visible = false;
}

function revealSectionText(index) {
    return revealTextMesh(sectionTexts[index]);
}

function hideSectionText(index) {
    return hideTextMesh(sectionTexts[index]);
}

function revealTitleText() {
    return revealTextMesh(titleText);
}

function hideTitleText() {
    return hideTextMesh(titleText);
}

function revealScrollHintText() {
    return revealTextMesh(scrollHintText);
}

function hideScrollHintText() {
    return hideTextMesh(scrollHintText);
}

function toVerticalText(text) {
    return text.split("").join("\n");
}

function generateStars() {
    const geometry = new THREE.SphereGeometry(0.25, 24, 24);
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const star = new THREE.Mesh(geometry, material);
    const [x, y, z] = Array(3).fill().map(() => THREE.MathUtils.randFloatSpread(800));
    star.position.set(x, y, z);
    const uiScale = getUIScale();
    star.scale.set(uiScale, uiScale, uiScale);
    scene.add(star);
    stars.push(star);
}

Array(STAR_COUNT).fill().forEach(generateStars);

function createTitleText() {
    const outText = new Text();
    const pos = getTitlePos();

    outText.userData.fullText = TITLE_TEXT;
    outText.text = "";
    outText.font = TITLE_FONT;
    outText.fontSize = getScaledFontSize(TITLE_FONT_SIZE);
    outText.color = 0xffffff;
    outText.maxWidth = getScaledMaxWidth();
    outText.position.set(pos.x, pos.y, pos.z);
    outText.textAlign = "left";
    outText.anchorX = "left";
    outText.anchorY = "middle";
    outText.visible = false;
    outText.sync();

    scene.add(outText);
    return outText;
}

function createScrollHintText() {
    const outText = new Text();
    const pos = getScrollHintPos();
    const verticalText = toVerticalText(SCROLL_HINT_TEXT);

    outText.userData.fullText = verticalText;
    outText.text = "";
    outText.font = TEXT_FONT;
    outText.fontSize = getScaledFontSize(SCROLL_HINT_FONT_SIZE);
    outText.color = 0xffffff;
    outText.maxWidth = getScaledMaxWidth();
    outText.position.set(pos.x, pos.y, pos.z);
    outText.textAlign = "center";
    outText.anchorX = "center";
    outText.anchorY = "top";
    outText.visible = false;
    outText.sync();

    scene.add(outText);
    return outText;
}

function createSectionText(section) {
    const outText = new Text();
    const pos = getTextPos(section);

    outText.userData.fullText = section.text;
    outText.text = "";
    outText.font = TEXT_FONT;
    outText.fontSize = getScaledFontSize(TEXT_FONT_SIZE);
    outText.color = 0xffffff;
    outText.maxWidth = getScaledMaxWidth();
    outText.position.set(pos.x, pos.y, pos.z);
    outText.textAlign = "left";
    outText.anchorX = "left";
    outText.anchorY = "middle";
    outText.visible = false;
    outText.sync();

    scene.add(outText);
    return outText;
}

function initSectionTexts() {
    titleText = createTitleText();
    scrollHintText = createScrollHintText();
    sectionTexts = TEXT_SECTIONS.map((section) => createSectionText(section));
}

function createLinkedInCube() {
    const texture = new THREE.TextureLoader().load(LINKEDIN_TEXTURE_PATH);
    const pos = getLinkedInCubePos();
    const uiScale = getUIScale();

    const cube = new THREE.Mesh(
        new THREE.BoxGeometry(LINKEDIN_CUBE_SIZE, LINKEDIN_CUBE_SIZE, LINKEDIN_CUBE_SIZE),
        new THREE.MeshBasicMaterial({ map: texture })
    );

    cube.position.set(pos.x, pos.y, pos.z);
    cube.userData.uiScale = uiScale;
    cube.scale.set(uiScale, uiScale, uiScale);
    cube.visible = false;
    scene.add(cube);
    return cube;
}

function setLinkedInCubeVisible(visible) {
    if (!linkedInCube) return;

    linkedInCube.visible = visible;

    if (!visible) {
        linkedInCubeHovered = false;
        linkedInCubeScale = LINKEDIN_CUBE_SCALE_MIN;
        const uiScale = linkedInCube.userData.uiScale ?? 1;
        linkedInCube.scale.set(
            uiScale * LINKEDIN_CUBE_SCALE_MIN,
            uiScale * LINKEDIN_CUBE_SCALE_MIN,
            uiScale * LINKEDIN_CUBE_SCALE_MIN
        );
        canvas.style.cursor = "default";
    }
}

function getLinkedInCubeTargetPos() {
    const pos = getLinkedInCubePos();
    return { x: pos.x, y: pos.y, z: pos.z };
}

function spinLinkedInCube() {
    if (!linkedInCube || !linkedInCube.visible) return;

    linkedInCube.rotation.x += LINKEDIN_CUBE_SPIN_X;
    linkedInCube.rotation.y += LINKEDIN_CUBE_SPIN_Y;
    linkedInCube.rotation.z += LINKEDIN_CUBE_SPIN_Z;
}

function updateLinkedInCubeHover() {
    if (!linkedInCube || !linkedInCube.visible) return;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObject(linkedInCube);

    if (intersects.length > 0) {
        if (!linkedInCubeHovered) {
            linkedInCubeHovered = true;
            linkedInCubeScale = LINKEDIN_CUBE_SCALE_MIN;
            linkedInCubeScaleGrowing = true;
        }

        if (linkedInCubeScaleGrowing) {
            linkedInCubeScale += LINKEDIN_CUBE_SCALE_STEP;
            if (linkedInCubeScale >= LINKEDIN_CUBE_SCALE_MAX) {
                linkedInCubeScaleGrowing = false;
            }
        } else {
            linkedInCubeScale -= LINKEDIN_CUBE_SCALE_STEP;
            if (linkedInCubeScale <= LINKEDIN_CUBE_SCALE_MIN) {
                linkedInCubeScaleGrowing = true;
            }
        }

        linkedInCube.scale.set(
            linkedInCube.userData.uiScale * linkedInCubeScale,
            linkedInCube.userData.uiScale * linkedInCubeScale,
            linkedInCube.userData.uiScale * linkedInCubeScale
        );
        canvas.style.cursor = "pointer";
    } else if (linkedInCubeHovered) {
        linkedInCubeHovered = false;
        linkedInCubeScale = LINKEDIN_CUBE_SCALE_MIN;
        const uiScale = linkedInCube.userData.uiScale ?? 1;
        linkedInCube.scale.set(
            uiScale * LINKEDIN_CUBE_SCALE_MIN,
            uiScale * LINKEDIN_CUBE_SCALE_MIN,
            uiScale * LINKEDIN_CUBE_SCALE_MIN
        );
        canvas.style.cursor = "default";
    }
}

function setupLinkedInCubeInteraction() {
    window.addEventListener("mousemove", (event) => {
        mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    });

    window.addEventListener("click", () => {
        if (!linkedInCube || !linkedInCube.visible) return;

        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObject(linkedInCube);

        if (intersects.length > 0) {
            window.open(LINKEDIN_URL, "_blank", "noopener,noreferrer");
        }
    });
}

function applyUIScaling() {
    const uiScale = getUIScale();

    stars.forEach((star) => {
        star.scale.set(uiScale, uiScale, uiScale);
    });

    if (linkedInCube) {
        linkedInCube.userData.uiScale = uiScale;
        linkedInCube.scale.set(
            uiScale * linkedInCubeScale,
            uiScale * linkedInCubeScale,
            uiScale * linkedInCubeScale
        );
    }

    const textMeshes = [titleText, scrollHintText, ...sectionTexts].filter(Boolean);
    textMeshes.forEach((textMesh, i) => {
        const baseFontSize = i === 0
            ? TITLE_FONT_SIZE
            : i === 1
                ? SCROLL_HINT_FONT_SIZE
                : TEXT_FONT_SIZE;
        textMesh.fontSize = getScaledFontSize(baseFontSize);
        textMesh.maxWidth = getScaledMaxWidth();
        textMesh.sync();
    });
}

function applyViewportLayout() {
    updateBodyMobileClass();

    const mobile = isMobileView();
    const mobileChanged = mobile !== isMobile;
    isMobile = mobile;

    applyUIScaling();

    if (!mobileChanged) return;

    sectionTexts.forEach((textMesh, i) => {
        const pos = getTextPos(TEXT_SECTIONS[i]);
        textMesh.position.set(pos.x, pos.y, pos.z);
        textMesh.sync();
    });

    if (titleText) {
        const titlePos = getTitlePos();
        titleText.position.set(titlePos.x, titlePos.y, titlePos.z);
        titleText.sync();
    }

    if (scrollHintText) {
        const hintPos = getScrollHintPos();
        scrollHintText.position.set(hintPos.x, hintPos.y, hintPos.z);
        scrollHintText.sync();
    }

    if (linkedInCube) {
        const cubePos = getLinkedInCubeTargetPos();
        linkedInCube.position.set(cubePos.x, cubePos.y, cubePos.z);
    }
}

function warmupSectionTexts() {
    const meshes = titleText
        ? [titleText, scrollHintText, ...sectionTexts].filter(Boolean)
        : sectionTexts;

    return Promise.all(
        meshes.map(
            (textMesh) =>
                new Promise((resolve) => {
                    textMesh.text = textMesh.userData.fullText;
                    textMesh.sync(() => {
                        textMesh.text = "";
                        textMesh.visible = false;
                        textMesh.sync(resolve);
                    });
                })
        )
    );
}

function setCameraLeftOfModel() {
    camera.position.set(
        modelGroup.position.x - camLeftOffset,
        modelGroup.position.y + camHeightOffset,
        cameraZ
    );
}

function getScrollProgress() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    return maxScroll > 0 ? THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1) : 0;
}

function onSectionChanged(oldIndex) {
    updateStatus();

    hideSectionText(oldIndex);
    if (oldIndex === 0) {
        hideTitleText();
        hideScrollHintText();
    }

    if (currentIndex === 0) {
        revealTitleText();
        revealScrollHintText();
    }
    revealSectionText(currentIndex);

    setLinkedInCubeVisible(currentIndex === LINKEDIN_CUBE_SECTION_INDEX);
}

// native scroll drives the scene: model slides continuously between
// section positions, and the current section is whichever you're closest to
function updateSceneFromScroll() {
    if (!modelGroup) return;

    const progress = getScrollProgress();
    const segment = progress * (MODEL_SECTIONS.length - 1);
    const i = Math.min(Math.floor(segment), MODEL_SECTIONS.length - 2);
    const t = segment - i;

    const from = getModelPos(MODEL_SECTIONS[i]);
    const to = getModelPos(MODEL_SECTIONS[i + 1]);
    modelGroup.position.set(
        THREE.MathUtils.lerp(from.x, to.x, t),
        THREE.MathUtils.lerp(from.y, to.y, t),
        THREE.MathUtils.lerp(from.z, to.z, t)
    );
    setCameraLeftOfModel();

    const newIndex = Math.round(segment);
    if (newIndex !== currentIndex) {
        const oldIndex = currentIndex;
        currentIndex = newIndex;
        onSectionChanged(oldIndex);
    }
}

loader.load(
    MODEL_PATH,
    (gltf) => {
        modelGroup = new THREE.Group();

        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxSize = Math.max(size.x, size.y, size.z);

        //gltf.scene.position.sub(center);
        modelGroup.add(gltf.scene);

        const start = MODEL_SECTIONS[0];
        const startPos = getModelPos(start);
        modelGroup.position.set(startPos.x, startPos.y, startPos.z);
        scene.add(modelGroup);

        modelLookHeight = size.y * 0.35;
        camLeftOffset = maxSize * CAM_LEFT_FACTOR;
        camHeightOffset = maxSize * CAM_HEIGHT_FACTOR;
        cameraZ = maxSize * CAM_DISTANCE_FACTOR;
        camera.near = Math.max(maxSize / 100, 0.01);
        camera.far = Math.max(maxSize * 100, 2000);
        camera.updateProjectionMatrix();

        setCameraLeftOfModel();
        logCameraPosition("Camera (setCameraLeftOfModel)");
        linkedInCube = createLinkedInCube();
        setupLinkedInCubeInteraction();
        initSectionTexts();
        applyViewportLayout();
        warmupSectionTexts().then(() => {
            logModelPosition("Model (loaded)");
            updateStatus();
            onModelLoaded();
        });
    },
    (xhr) => {
        if (xhr.lengthComputable) {
            const pct = (xhr.loaded / xhr.total) * 100;
            updateLoaderProgress(pct);
        }
    },
    (error) => {
        console.error("Failed to load GLB:", error);
        statusLabel.textContent = "Failed to load model - check path or run with a local server.";
        modelLoaded = true;
        nameRevealComplete = true;
        tryHideLoader();
    }
);

window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyViewportLayout();
});

function animate() {
    requestAnimationFrame(animate);

    updateSceneFromScroll();

    if (modelGroup) {
        lookTarget.copy(modelGroup.position);
        lookTarget.y += modelLookHeight;
        // camera.lookAt(lookTarget);
    }

    if (ENABLE_ORBIT_CONTROLS && controls) {
        controls.update();
    }

    spinLinkedInCube();
    updateLinkedInCubeHover();

    renderer.render(scene, camera);
}

animate();
