const VIEW_BOX = { minX: 150.77, minY: 70.84, size: 2520 };
const DEFAULT_COLOR = "#1793D1";

const START_POINT = [1410.68, 222.04];
const BEZIER_SEGMENTS = [
    [1747.44, 1010.71, 1910.55, 1327.36, 2253.60, 1946.66],
    [2168.10, 1900.14, 2057.91, 1849.31, 1949.92, 1827.50],
    [2071.73, 1882.65, 2277.48, 2040.42, 2330.97, 2089.83],
    [2330.97, 2089.83, 2518.49, 2437.45, 2518.49, 2437.45],
    [2272.71, 2279.20, 1779.83, 2063.40, 1652.07, 2063.97],
    [1687.60, 1956.31, 1672.95, 1515.58, 1405.06, 1513.86],
    [1253.20, 1517.73, 1116.53, 1768.51, 1180.08, 2062.09],
    [927.11, 2094.83, 541.04, 2299.42, 303.05, 2437.97],
    [307.87, 2439.63, 1125.45, 929.33, 1110.05, 924.02],
    [1179.48, 984.85, 1313.83, 1060.19, 1426.52, 1104.55],
    [1384.85, 1080.69, 1214.96, 940.57, 1143.02, 855.35],
    [1149.90, 856.08, 1392.44, 271.92, 1410.68, 222.04]
];

const bezierCanvas = document.getElementById("bezierCanvas");
const bezierCtx = bezierCanvas.getContext("2d");
const svgPath = document.getElementById("svgPath");
const embossMidStop = document.getElementById("embossMidStop");
const pngLogo = document.getElementById("pngLogo");

const colorPicker = document.getElementById("colorPicker");
const colorHex = document.getElementById("colorHex");
const swatches = document.querySelectorAll(".swatch");
const stylePills = document.querySelectorAll(".style-pill");
const navButtons = document.querySelectorAll(".nav-btn");
const brandHome = document.getElementById("brandHome");
const stages = document.querySelectorAll(".stage");

let currentColor = DEFAULT_COLOR;
let currentStyle = "neon";

// Keep an offscreen reference of the original archlogo.png for raster tinting
const basePngImage = new Image();
let basePngReady = false;
basePngImage.onload = () => {
    basePngReady = true;
};
basePngImage.src = "archlogo.png";

const offscreenPngCanvas = document.createElement("canvas");
offscreenPngCanvas.width = 512;
offscreenPngCanvas.height = 512;
const offscreenPngCtx = offscreenPngCanvas.getContext("2d");

function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    const value = parseInt(clean, 16);
    return {
        r: (value >> 16) & 255,
        g: (value >> 8) & 255,
        b: value & 255
    };
}

function rgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function traceArchPath(ctx, scale) {
    const toPx = (x, y) => [
        (x - VIEW_BOX.minX) * scale,
        (y - VIEW_BOX.minY) * scale
    ];

    ctx.beginPath();
    const [sx, sy] = toPx(START_POINT[0], START_POINT[1]);
    ctx.moveTo(sx, sy);

    for (const [cx1, cy1, cx2, cy2, ex, ey] of BEZIER_SEGMENTS) {
        const [p1x, p1y] = toPx(cx1, cy1);
        const [p2x, p2y] = toPx(cx2, cy2);
        const [px, py] = toPx(ex, ey);
        ctx.bezierCurveTo(p1x, p1y, p2x, p2y, px, py);
    }
    ctx.closePath();
}

function drawBezierControlOverlay(ctx, scale, color) {
    const toPx = (x, y) => [
        (x - VIEW_BOX.minX) * scale,
        (y - VIEW_BOX.minY) * scale
    ];

    let prev = toPx(START_POINT[0], START_POINT[1]);
    const anchors = [prev];

    ctx.save();
    ctx.lineWidth = Math.max(1, scale * 7);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";

    for (const [cx1, cy1, cx2, cy2, ex, ey] of BEZIER_SEGMENTS) {
        const c1 = toPx(cx1, cy1);
        const c2 = toPx(cx2, cy2);
        const end = toPx(ex, ey);

        // Tangent handle lines
        ctx.beginPath();
        ctx.moveTo(prev[0], prev[1]);
        ctx.lineTo(c1[0], c1[1]);
        ctx.moveTo(end[0], end[1]);
        ctx.lineTo(c2[0], c2[1]);
        ctx.stroke();

        // Control point handles (hollow circles)
        for (const [hx, hy] of [c1, c2]) {
            ctx.beginPath();
            ctx.arc(hx, hy, Math.max(2.2, scale * 20), 0, Math.PI * 2);
            ctx.fillStyle = "#06101e";
            ctx.fill();
            ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
            ctx.stroke();
        }

        ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
        anchors.push(end);
        prev = end;
    }

    // Anchor vertices (solid glowing dots)
    for (const [ax, ay] of anchors) {
        ctx.beginPath();
        ctx.arc(ax, ay, Math.max(3, scale * 28), 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.fill();
    }
    ctx.restore();
}

function renderBezierCanvas() {
    const rect = bezierCanvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const pixelSize = Math.round(Math.min(rect.width, rect.height) * dpr);

    if (bezierCanvas.width !== pixelSize || bezierCanvas.height !== pixelSize) {
        bezierCanvas.width = pixelSize;
        bezierCanvas.height = pixelSize;
    }

    const ctx = bezierCtx;
    const scale = pixelSize / VIEW_BOX.size;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelSize, pixelSize);

    if (currentStyle === "hologram") {
        // Chromatic cyan & magenta hologram offsets
        ctx.save();
        ctx.translate(-4 * dpr, 0);
        traceArchPath(ctx, scale);
        ctx.fillStyle = "rgba(0, 255, 240, 0.42)";
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(4 * dpr, 0);
        traceArchPath(ctx, scale);
        ctx.fillStyle = "rgba(255, 45, 130, 0.38)";
        ctx.fill();
        ctx.restore();
    }

    ctx.save();
    traceArchPath(ctx, scale);

    if (currentStyle === "neon") {
        ctx.shadowColor = rgba(currentColor, 0.78);
        ctx.shadowBlur = 22 * dpr;
        ctx.fillStyle = currentColor;
        ctx.fill();
        // Second crisp pass so the logo stays sharp inside the glow
        ctx.shadowBlur = 8 * dpr;
        ctx.fill();
    } else if (currentStyle === "blueprint") {
        ctx.fillStyle = rgba(currentColor, 0.16);
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, 2.2 * dpr);
        ctx.strokeStyle = currentColor;
        ctx.shadowColor = rgba(currentColor, 0.55);
        ctx.shadowBlur = 10 * dpr;
        ctx.stroke();
        ctx.restore();
        drawBezierControlOverlay(ctx, scale, currentColor);
        return;
    } else if (currentStyle === "hologram") {
        ctx.shadowColor = rgba(currentColor, 0.7);
        ctx.shadowBlur = 16 * dpr;
        ctx.fillStyle = rgba(currentColor, 0.9);
        ctx.fill();
    } else if (currentStyle === "emboss") {
        const grad = ctx.createLinearGradient(0, 0, pixelSize, pixelSize);
        grad.addColorStop(0, "rgba(255, 255, 255, 0.72)");
        grad.addColorStop(0.45, currentColor);
        grad.addColorStop(1, "#05080f");

        ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
        ctx.shadowBlur = 18 * dpr;
        ctx.shadowOffsetY = 10 * dpr;
        ctx.fillStyle = grad;
        ctx.fill();
    }

    ctx.restore();
}

function updateSvg() {
    svgPath.setAttribute("fill", currentColor);
    embossMidStop.setAttribute("stop-color", currentColor);
}

function updatePng() {
    // Use the static archlogo.png file directly when in default Arch Blue & non-emboss style
    if (currentColor.toUpperCase() === DEFAULT_COLOR && currentStyle !== "emboss") {
        if (!pngLogo.getAttribute("src").endsWith("archlogo.png")) {
            pngLogo.src = "archlogo.png";
        }
        return;
    }

    const size = offscreenPngCanvas.width;
    const ctx = offscreenPngCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const drawTintedViaVector = () => {
        ctx.clearRect(0, 0, size, size);
        traceArchPath(ctx, size / VIEW_BOX.size);
        if (currentStyle === "emboss") {
            const grad = ctx.createLinearGradient(0, 0, size, size);
            grad.addColorStop(0, "rgba(255, 255, 255, 0.72)");
            grad.addColorStop(0.45, currentColor);
            grad.addColorStop(1, "#05080f");
            ctx.fillStyle = grad;
        } else {
            ctx.fillStyle = currentColor;
        }
        ctx.fill();
        pngLogo.src = offscreenPngCanvas.toDataURL("image/png");
    };

    // Prefer tinting the loaded archlogo.png bitmap; fall back cleanly if opened via file://
    if (basePngReady && currentStyle !== "emboss") {
        try {
            ctx.globalCompositeOperation = "source-over";
            ctx.drawImage(basePngImage, 0, 0, size, size);
            ctx.globalCompositeOperation = "source-in";
            ctx.fillStyle = currentColor;
            ctx.fillRect(0, 0, size, size);
            ctx.globalCompositeOperation = "source-over";
            pngLogo.src = offscreenPngCanvas.toDataURL("image/png");
            return;
        } catch (_err) {
            ctx.globalCompositeOperation = "source-over";
        }
    }

    drawTintedViaVector();
}

function applyThemeColor(hex) {
    currentColor = hex.toUpperCase();
    document.documentElement.style.setProperty("--logo-color", currentColor);
    document.documentElement.style.setProperty("--logo-glow", rgba(currentColor, 0.55));
    document.documentElement.style.setProperty("--logo-glow-soft", rgba(currentColor, 0.16));

    colorPicker.value = currentColor;
    colorHex.textContent = currentColor;

    swatches.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.color.toUpperCase() === currentColor);
    });

    updateSvg();
    updatePng();
    renderBezierCanvas();
}

function applyRenderingStyle(styleName) {
    currentStyle = styleName;
    document.body.dataset.style = styleName;

    stylePills.forEach((pill) => {
        pill.classList.toggle("active", pill.dataset.style === styleName);
    });

    updatePng();
    renderBezierCanvas();
}

function applyView(viewName) {
    document.body.dataset.view = viewName;
    navButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.target === viewName);
    });
    requestAnimationFrame(renderBezierCanvas);
}

// Event Listeners
colorPicker.addEventListener("input", (e) => {
    applyThemeColor(e.target.value);
});

swatches.forEach((btn) => {
    btn.addEventListener("click", () => {
        applyThemeColor(btn.dataset.color);
    });
});

stylePills.forEach((pill) => {
    pill.addEventListener("click", () => {
        applyRenderingStyle(pill.dataset.style);
    });
});

navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        applyView(btn.dataset.target);
    });
});

brandHome.addEventListener("click", (e) => {
    e.preventDefault();
    applyView("all");
});

// Interactive 3D tilt for the 3D Emboss style
stages.forEach((stage) => {
    stage.addEventListener("mousemove", (e) => {
        if (currentStyle !== "emboss") return;
        const rect = stage.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        stage.style.setProperty("--tilt-x", `${(-y * 18).toFixed(2)}deg`);
        stage.style.setProperty("--tilt-y", `${(x * 18).toFixed(2)}deg`);
        stage.style.setProperty("--tilt-scale", "1.04");
    });

    stage.addEventListener("mouseleave", () => {
        stage.style.setProperty("--tilt-x", "0deg");
        stage.style.setProperty("--tilt-y", "0deg");
        stage.style.setProperty("--tilt-scale", "1");
    });
});

window.addEventListener("resize", renderBezierCanvas);

// Initial render
applyThemeColor(DEFAULT_COLOR);
applyRenderingStyle("neon");
applyView("all");
