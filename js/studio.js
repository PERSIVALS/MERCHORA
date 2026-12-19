(() => {
  const byId = (id) => document.getElementById(id);
  const designCanvas = byId("designCanvas");
  if (!designCanvas) return;

  const designCtx = designCanvas.getContext("2d");
  const DESIGN_STORAGE_KEY = "merchora_design_config";

  const GENERAL_SWATCHES = [
    ["Biru Merchora", "#1d708f"],
    ["Hitam Arang", "#20282d"],
    ["Putih Tulang", "#f5f2ea"],
    ["Merah Merchora", "#bb292d"],
    ["Emas Merchora", "#f7b334"],
    ["Navy Klasik", "#1b3252"],
    ["Hijau Sage", "#6d8471"],
    ["Krem Hangat", "#e6d8bd"]
  ];

  const STUDIO_BACKGROUNDS = {
    cream: { fill: "#f4ead6", ring: "#ffffff66", inner: "#1d708f12", shadow: "rgba(35,49,39,.13)" },
    light: { fill: "#f7fafb", ring: "#ffffff", inner: "#1d708f0d", shadow: "rgba(25,49,62,.10)" },
    gray: { fill: "#e4eaed", ring: "#ffffff88", inner: "#19313e0f", shadow: "rgba(25,49,62,.14)" },
    dark: { fill: "#182832", ring: "#ffffff12", inner: "#1d708f24", shadow: "rgba(0,0,0,.38)" }
  };

  function defaultSideState() {
    return {
      text: "",
      subText: "",
      textColor: "#ffffff",
      font: "Arial, sans-serif",
      textSize: 40,
      textSpacing: 0,
      textUppercase: false,
      textOutline: true,
      textPos: "below",
      textX: 0,
      textY: 50,
      scale: 100,
      artX: 0,
      artY: 50,
      artRotate: 0,
      artOpacity: 100,
      image: ""
    };
  }

  let state = {
    product: "Kaos Custom",
    color: "#1d708f",
    side: "front",
    studioBg: "cream",
    showGuide: true,
    printMethod: "DTF Full Color",
    sides: {
      front: defaultSideState(),
      back: defaultSideState()
    }
  };

  const loadedImages = { front: null, back: null };
  let lastArtBox = null;
  let lastTextBox = null;
  let dragStart = null;
  let zoomed = false;
  let viewScale = 1;

  // Photo placement and print rectangles share the 900 × 760 canvas coordinates.
  // Midtone is the sum of RGB at a normally lit point on each material.
  const mockups = {
    "Hoodie Custom": {
      front: {
        file: "try-on/hoodie-royal-blue.webp", x: 139, y: 19, height: 680, midtone: 205,
        shadow: [450, 680, 258], area: { cx: 449, cy: 370, w: 254, h: 102 }
      },
      back: {
        file: "hoodie_back.webp", x: 139, y: 19, height: 680, midtone: 205,
        shadow: [450, 680, 258], area: { cx: 450, cy: 408, w: 274, h: 330 }
      }
    },
    "Tote Bag Custom": {
      front: {
        file: "tote_bag_blank.png", x: 185, y: 0, height: 714, midtone: 620,
        shadow: [452, 656, 225], area: { cx: 453, cy: 480, w: 314, h: 268 }
      }
    },
    "Mug Custom": {
      front: {
        file: "mug_blank.png", x: 62, y: 65, height: 590, midtone: 605,
        shadow: [377, 581, 182], area: { cx: 376, cy: 374, w: 246, h: 296 }
      }
    },
    "Tumbler Custom": {
      front: {
        file: "tumbler_blank.png", x: 238, y: 0, height: 734, midtone: 195,
        shadow: [451, 678, 130], area: { cx: 451, cy: 390, w: 174, h: 362 }
      }
    }
  };

  // Local file images can taint the canvas, blocking pixel reads and PNG downloads.
  let offlinePhotos;
  async function photoSource(file) {
    if (location.protocol !== "file:") return "assets/" + file;
    if (!offlinePhotos) {
      offlinePhotos = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.onload = () => resolve(window.MERCHORA_STUDIO_PHOTOS);
        script.onerror = reject;
        script.src = "js/studio-file-assets.js";
        document.head.append(script);
      });
    }
    return (await offlinePhotos)[file];
  }

  async function loadPhoto(model) {
    model.loading = true;
    try {
      const img = new Image();
      img.src = await photoSource(model.file);
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.height = model.height;
      canvas.width = Math.round(img.width * model.height / img.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      model.photo = { canvas, ctx, pixels, original: pixels.data.slice() };
    } catch {
      model.failed = true;
    }
    renderCanvas();
  }

  // Reuse the last tint during drags. Keep folds, highlights and the neutral
  // metal lid and foot of the tumbler independent of the selected body color.
  function tintedPhoto(model, color) {
    const photo = model.photo;
    if (photo.color === color) return photo.canvas;
    const { original, pixels, canvas, ctx } = photo;
    const channels = color.slice(1).match(/../g).map(hex => parseInt(hex, 16));
    const isTumbler = model === mockups["Tumbler Custom"].front;
    const highlight = isTumbler ? 0.5 : 1.1;
    const shades = channels.map(channel => Uint8ClampedArray.from({ length: 766 }, (_, i) => {
      const light = i / model.midtone;
      return light < 1 ? channel * light : channel + (255 - channel) * (light - 1) * highlight;
    }));
    for (let i = 0; i < original.length; i += 4) {
      if (original[i + 3] < 8) {
        pixels.data[i + 3] = 0;
        continue;
      }
      if (isTumbler && original[i + 2] - original[i] < 22) continue;
      const light = original[i] + original[i + 1] + original[i + 2];
      pixels.data[i] = shades[0][light];
      pixels.data[i + 1] = shades[1][light];
      pixels.data[i + 2] = shades[2][light];
    }
    ctx.putImageData(pixels, 0, 0);
    photo.color = color;
    return canvas;
  }

  // Heather texture for back-view shirt rendering
  const backHeather = document.createElement("canvas");
  backHeather.width = 137;
  backHeather.height = 121;
  const bCtx = backHeather.getContext("2d");
  let seed = 137;
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 1400; i++) {
    bCtx.fillStyle = i % 3 ? "#ffffff32" : "#11242c35";
    bCtx.fillRect(rand() * backHeather.width, rand() * backHeather.height, 1 + rand() * 4, 0.5 + rand());
  }

  function supportsBackSide(product) {
    return product === "Kaos Custom" || product === "Hoodie Custom";
  }

  function activeSideKey() {
    return supportsBackSide(state.product) ? state.side : "front";
  }

  function activeSide() {
    return state.sides[activeSideKey()];
  }

  function roundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawShirtBack(ctx, modelId, color, fabric) {
    const extraWidth = modelId === "boxy" ? 29 : 0;
    const hem = modelId === "boxy" ? 578 : 608;
    const body = new Path2D();
    body.moveTo(391, 152);
    body.quadraticCurveTo(450, 160, 509, 152);
    body.quadraticCurveTo(552, 160, 594 + extraWidth, 183);
    body.quadraticCurveTo(661 + extraWidth, 238, 719 + extraWidth, 302);
    body.lineTo(647 + extraWidth, 378);
    body.quadraticCurveTo(618 + extraWidth, 357, 590 + extraWidth, 330);
    body.quadraticCurveTo(584 + extraWidth, 460, 589 + extraWidth, hem);
    body.quadraticCurveTo(450, hem + 11, 311 - extraWidth, hem);
    body.quadraticCurveTo(316 - extraWidth, 467, 310 - extraWidth, 330);
    body.quadraticCurveTo(281 - extraWidth, 356, 253 - extraWidth, 378);
    body.lineTo(181 - extraWidth, 302);
    body.quadraticCurveTo(239 - extraWidth, 237, 306 - extraWidth, 183);
    body.quadraticCurveTo(350, 160, 391, 152);
    body.closePath();

    ctx.save();
    ctx.shadowColor = "#1a34454a";
    ctx.shadowBlur = 25;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = color;
    ctx.fill(body);
    ctx.shadowColor = "transparent";
    ctx.clip(body);

    if (fabric === "heather") {
      ctx.fillStyle = ctx.createPattern(backHeather, "repeat");
      ctx.fill(body);
    }

    const lighting = ctx.createLinearGradient(180, 240, 730, 280);
    lighting.addColorStop(0, "#14202c3a");
    lighting.addColorStop(0.25, "#ffffff1a");
    lighting.addColorStop(0.5, "#ffffff0c");
    lighting.addColorStop(0.75, "#172a3222");
    lighting.addColorStop(1, "#14202c3d");
    ctx.fillStyle = lighting;
    ctx.fill(body);

    // Subtle back collar rib & shoulder seam
    ctx.beginPath();
    ctx.moveTo(391, 152);
    ctx.quadraticCurveTo(450, 168, 509, 152);
    ctx.strokeStyle = modelId === "ringer" ? "#25453e" : "#2130384a";
    ctx.lineWidth = modelId === "ringer" ? 14 : 9;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(184 - extraWidth, 297);
    ctx.lineTo(259 - extraWidth, 376);
    ctx.moveTo(641 + extraWidth, 376);
    ctx.lineTo(716 + extraWidth, 297);
    ctx.strokeStyle = modelId === "ringer" ? "#25453e" : "#2130384a";
    ctx.lineWidth = modelId === "ringer" ? 16 : 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(311 - extraWidth, hem - 13);
    ctx.quadraticCurveTo(450, hem + 1, 589 + extraWidth, hem - 13);
    ctx.strokeStyle = "#26363c36";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function drawMerchBase(model, sideKey) {
    if (model) {
      designCtx.drawImage(tintedPhoto(model, state.color), model.x, model.y);
    } else if (sideKey === "back") {
      drawShirtBack(designCtx, byId("model-kaos").value, state.color, byId("corak-kaos").value);
    } else {
      koleksiKaos.draw(designCtx, state.color);
    }
  }

  function printArea() {
    const side = activeSideKey();
    return mockups[state.product]?.[side].area || (side === "back"
      ? { cx: 450, cy: 385, w: 230, h: 270 }
      : { cx: 450, cy: 390, w: 230, h: 265 });
  }

  function drawSpacedText(ctx, text, x, y, spacing, maxWidth, stroke) {
    if (!spacing) {
      if (stroke) ctx.strokeText(text, x, y, maxWidth);
      ctx.fillText(text, x, y, maxWidth);
      return;
    }
    const chars = Array.from(text);
    const widths = chars.map((c) => ctx.measureText(c).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
    const scale = totalW > maxWidth ? maxWidth / totalW : 1;
    let curX = x - (totalW * scale) / 2;
    ctx.save();
    ctx.textAlign = "left";
    chars.forEach((ch, idx) => {
      const charX = curX;
      if (stroke) ctx.strokeText(ch, charX, y, widths[idx] * scale);
      ctx.fillText(ch, charX, y, widths[idx] * scale);
      curX += (widths[idx] + spacing) * scale;
    });
    ctx.restore();
  }

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function setPositionLimits(id, min, max, value) {
    const input = byId(id);
    input.min = Math.round(min);
    input.max = Math.round(max);
    input.disabled = input.min === input.max;
    input.value = value;
    const pos = Number(input.value);
    byId(id + "Value").textContent = id.endsWith("X")
      ? (pos === 0 ? "Tengah" : pos > 0 ? "+" + pos : String(pos))
      : (pos < 49 ? "Atas" : pos > 51 ? "Bawah" : "Tengah");
  }

  function drawDesign(ctx, area, s, img, guide) {
    const format = value => s.textUppercase ? value.trim().toUpperCase() : value.trim();
    const main = format(s.text);
    const sub = format(s.subText);
    const hasText = main || sub;
    const linked = img && hasText && s.textPos !== "free";
    const above = s.textPos === "above";
    const width = area.w - 12;
    const height = area.h - 12;
    const lineHeight = (main ? 1.1 : 0) + (sub ? 0.56 : 0);
    const spacing = Number(s.textSpacing);
    const maxW = width - 8;
    // Fit short labels proportionally before compressing very long lines.
    ctx.font = `900 ${s.textSize}px ${s.font}`;
    const labelWidth = ctx.measureText(main).width + spacing * Math.max(0, main.length - 1);
    const fitSize = s.textSize * Math.min(1, maxW / (labelWidth || 1));
    const size = Math.min(Math.max(14, fitSize), height * (linked ? 0.44 : 1) / (lineHeight || 1));
    const textH = size * lineHeight;
    const reserved = linked ? textH + 5 : 0;
    let artX = area.cx;
    let artY = area.cy;
    let artH = 0;

    ctx.save();
    ctx.beginPath();
    ctx.rect(area.cx - area.w / 2, area.cy - area.h / 2, area.w, area.h);
    ctx.clip();
    if (img) {
      // Fit the rotated bounds so dragging never pushes a corner off the product.
      const angle = s.artRotate * Math.PI / 180;
      const cos = Math.abs(Math.cos(angle));
      const sin = Math.abs(Math.sin(angle));
      const rotatedW = img.width * cos + img.height * sin;
      const rotatedH = img.height * cos + img.width * sin;
      const ratio = Math.min(
        width * 0.78 / img.width * s.scale / 100,
        height * 0.62 / img.height * s.scale / 100,
        width / rotatedW, (height - reserved) / rotatedH
      );
      const artW = rotatedW * ratio;
      artH = rotatedH * ratio;
      const roomX = (width - artW) / 2;
      const roomY = (height - artH) / 2;
      const top = -roomY + (above ? reserved : 0);
      const bottom = roomY - (above ? 0 : reserved);
      artX += clamp(s.artX, -roomX, roomX);
      artY += clamp((s.artY - 50) * area.h / 100, top, bottom);
      setPositionLimits("designArtX", -roomX, roomX, s.artX);
      setPositionLimits("designY", 50 + top * 100 / area.h, 50 + bottom * 100 / area.h, s.artY);
      ctx.save();
      ctx.globalAlpha = s.artOpacity / 100;
      ctx.translate(artX, artY);
      ctx.rotate(angle);
      const w = img.width * ratio;
      const h = img.height * ratio;
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
      lastArtBox = { cx: artX, cy: artY, w, h, angle };
    } else {
      setPositionLimits("designArtX", -width / 2, width / 2, s.artX);
      setPositionLimits("designY", 0, 100, s.artY);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (hasText) {
      const mainFont = `900 ${size}px ${s.font}`;
      const subFont = `700 ${size * 0.48}px ${s.font}`;
      ctx.font = mainFont;
      const mainW = ctx.measureText(main).width + spacing * Math.max(0, main.length - 1);
      ctx.font = subFont;
      const subW = ctx.measureText(sub).width + spacing * 0.6 * Math.max(0, sub.length - 1);
      const textW = Math.min(maxW, Math.max(mainW, subW));
      const roomX = (maxW - textW) / 2;
      const roomY = (height - textH) / 2;
      setPositionLimits("designTextX", -roomX, roomX, s.textX);
      setPositionLimits("designTextY", 50 - roomY * 100 / area.h, 50 + roomY * 100 / area.h, s.textY);
      const tx = area.cx + clamp(linked ? artX - area.cx : s.textX, -roomX, roomX);
      const ty = linked
        ? artY + (above ? -1 : 1) * ((artH + textH) / 2 + 5)
        : area.cy + clamp((s.textY - 50) * area.h / 100, -roomY, roomY);
      ctx.fillStyle = s.textColor;
      ctx.strokeStyle = "#00000055";
      if (s.textOutline) {
        ctx.shadowColor = "#00000038";
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 1;
      }
      if (main) {
        ctx.font = mainFont;
        ctx.lineWidth = size * 0.1;
        drawSpacedText(ctx, main, tx, ty - (sub ? size * 0.28 : 0), spacing, maxW, s.textOutline);
      }
      if (sub) {
        ctx.font = subFont;
        ctx.lineWidth = size * 0.06;
        drawSpacedText(ctx, sub, tx, ty + (main ? size * 0.55 : 0), spacing * 0.6, maxW, s.textOutline);
      }
      lastTextBox = { cx: tx, cy: ty, w: textW, h: textH, angle: 0 };
    } else {
      setPositionLimits("designTextX", -width / 2, width / 2, s.textX);
      setPositionLimits("designTextY", 0, 100, s.textY);
      if (!img && guide) {
        ctx.fillStyle = guide;
        ctx.font = "bold 20px Arial, sans-serif";
        ctx.fillText("Area cetak", area.cx, area.cy, width);
      }
    }
    ctx.restore();
  }

  function renderCanvas(exporting = false) {
    const ctx = designCtx;
    const sideKey = activeSideKey();
    const model = mockups[state.product]?.[sideKey];
    const area = printArea();
    const bg = STUDIO_BACKGROUNDS[state.studioBg] || STUDIO_BACKGROUNDS.cream;
    lastArtBox = lastTextBox = null;
    ctx.fillStyle = bg.fill;
    ctx.fillRect(0, 0, 900, 760);

    const pending = model && !model.photo;
    const restoring = activeSide().image && !loadedImages[sideKey];
    byId("downloadDesign").disabled = byId("useDesign").disabled = Boolean(pending || restoring);
    if (pending) {
      if (!model.loading) loadPhoto(model);
      ctx.save();
      ctx.fillStyle = state.studioBg === "dark" ? "#fff" : "#19313e";
      ctx.font = "bold 24px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(model.failed ? "Foto produk gagal dimuat. Muat ulang halaman." : "Memuat foto produk…", 450, 380);
      ctx.restore();
      return;
    }

    ctx.save();
    viewScale = zoomed && !exporting ? Math.min(710 / area.w, 590 / area.h) : 1;
    if (viewScale !== 1) {
      ctx.translate(450, 380);
      ctx.scale(viewScale, viewScale);
      ctx.translate(-area.cx, -area.cy);
    }
    ctx.fillStyle = bg.ring;
    ctx.beginPath();
    ctx.arc(450, 350, 285, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bg.inner;
    ctx.beginPath();
    ctx.arc(450, 350, 235, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bg.shadow;
    ctx.beginPath();
    const [x, y, radius] = model?.shadow || [450, 660, 230];
    ctx.ellipse(x, y, radius, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    drawMerchBase(model, sideKey);

    let guide;
    if (state.showGuide && !exporting) {
      const [r, g, b] = state.color.slice(1).match(/../g).map(hex => parseInt(hex, 16));
      guide = r * 0.3 + g * 0.59 + b * 0.11 > 150 ? "#19313ead" : "#ffffffc9";
      ctx.strokeStyle = guide;
      ctx.lineWidth = 2 / viewScale;
      ctx.setLineDash([8 / viewScale, 6 / viewScale]);
      roundedRect(ctx, area.cx - area.w / 2, area.cy - area.h / 2, area.w, area.h, 6);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawDesign(ctx, area, activeSide(), loadedImages[sideKey], guide);
    ctx.restore();
  }

  function renderGeneralPalette() {
    const wrap = byId("general-palet");
    if (!wrap) return;
    const isShirt = state.product === "Kaos Custom";
    wrap.hidden = isShirt;
    if (isShirt) return;

    if (!wrap.childElementCount) {
      GENERAL_SWATCHES.forEach(([name, hex]) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = name;
        btn.setAttribute("aria-label", "Warna " + name);
        btn.style.setProperty("--warna", hex);
        btn.dataset.color = hex;
        btn.addEventListener("click", () => {
          byId("designColor").value = hex;
          byId("designColor").dispatchEvent(new Event("input", { bubbles: true }));
        });
        wrap.append(btn);
      });
    }

    Array.from(wrap.children).forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.dataset.color.toLowerCase() === state.color.toLowerCase());
    });
    const match = GENERAL_SWATCHES.find((item) => item[1].toLowerCase() === state.color.toLowerCase());
    byId("studio-color-name").textContent = match ? `${match[0]} (${state.color})` : state.color;
  }

  function syncUI() {
    const sideKey = activeSideKey();
    const s = state.sides[sideKey];
    const hasBack = supportsBackSide(state.product);

    byId("designProduct").value = state.product;
    byId("designColor").value = state.color;

    document.querySelectorAll("[data-product-pill]").forEach((pill) => {
      const active = pill.dataset.productPill === state.product;
      pill.classList.toggle("active", active);
      pill.setAttribute("aria-pressed", String(active));
    });

    const sideWrap = byId("sideToggleWrap");
    if (sideWrap) sideWrap.hidden = !hasBack;
    document.querySelectorAll("[data-side-btn]").forEach((btn) => {
      const active = btn.dataset.sideBtn === sideKey;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    // Side-specific inputs
    byId("designText").value = s.text;
    byId("designSubText").value = s.subText;
    byId("designTextColor").value = s.textColor;
    byId("designFont").value = s.font;
    byId("designTextSize").value = s.textSize;
    byId("designTextSpacing").value = s.textSpacing;
    byId("designTextUppercase").checked = s.textUppercase;
    byId("designTextOutline").checked = s.textOutline;
    byId("designTextPos").value = s.textPos;
    byId("freeTextControls").hidden = s.textPos !== "free";

    byId("designScale").value = s.scale;
    byId("designArtRotate").value = s.artRotate;
    byId("designArtOpacity").value = s.artOpacity;
    byId("hapus-artwork").hidden = !s.image;
    byId("designFileHint").textContent = s.image
      ? "Artwork aktif pada sisi " + (sideKey === "back" ? "Belakang" : "Depan")
      : "PNG, JPG, atau WEBP · Maksimal 5 MB";

    // Global studio view options
    byId("designPrintMethod").value = state.printMethod;
    byId("designShowGuide").checked = state.showGuide;
    document.querySelectorAll("[data-bg-btn]").forEach((btn) => {
      const active = btn.dataset.bgBtn === state.studioBg;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    // Output labels
    byId("designScaleValue").textContent = s.scale + "%";
    byId("designArtRotateValue").textContent = s.artRotate + "°";
    byId("designArtOpacityValue").textContent = s.artOpacity + "%";
    byId("designTextSizeValue").textContent = s.textSize + "px";
    byId("designTextSpacingValue").textContent = s.textSpacing + "px";

    const sideLabel = hasBack ? ` · Sisi ${sideKey === "back" ? "Belakang" : "Depan"}` : "";
    byId("designProductLabel").textContent = state.product + sideLabel;

    if (typeof koleksiKaos !== "undefined") {
      koleksiKaos.updateEditor();
    }
    renderGeneralPalette();
    updateSpecSummary();
  }

  function updateSpecSummary() {
    const sideKey = activeSideKey();
    const s = state.sides[sideKey];
    const hasBack = supportsBackSide(state.product);
    let variantText = "Standar";
    let colorText = byId("studio-color-name").textContent || state.color;

    if (state.product === "Kaos Custom" && typeof koleksiKaos !== "undefined") {
      const info = koleksiKaos.details();
      variantText = info.label;
      colorText = info.color;
    }
    if (hasBack) {
      const f = state.sides.front;
      const b = state.sides.back;
      const frontUsed = Boolean(f.image || f.text.trim() || f.subText.trim());
      const backUsed = Boolean(b.image || b.text.trim() || b.subText.trim());
      const sideNote = frontUsed && backUsed ? "Depan & Belakang" : backUsed ? "Sisi Belakang" : "Sisi Depan";
      variantText += ` (${sideNote})`;
    }

    byId("specProduct").textContent = state.product;
    byId("specVariant").textContent = variantText;
    byId("specColor").textContent = colorText;
    byId("specMethod").textContent = state.printMethod;

    const elements = [];
    if (s.image) elements.push("Artwork");
    if (s.text.trim()) elements.push(`"${s.text.trim()}"`);
    if (s.subText.trim()) elements.push(`"${s.subText.trim()}"`);
    byId("specElements").textContent = elements.length ? elements.join(" + ") : "Belum ada elemen";
  }

  function saveState() {
    try {
      localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Abaikan jika kuota localStorage penuh karena gambar besar
    }
  }

  function loadImageForSide(sideKey, dataUrl) {
    if (!dataUrl) {
      loadedImages[sideKey] = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (state.sides[sideKey].image !== dataUrl) return;
      loadedImages[sideKey] = img;
      renderCanvas();
    };
    img.src = dataUrl;
  }

  function loadState() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(DESIGN_STORAGE_KEY) || "null");
    } catch (e) {
      saved = null;
    }

    if (saved) {
      if (saved.sides && saved.sides.front) {
        state.product = saved.product || state.product;
        state.color = saved.color || state.color;
        state.side = saved.side || "front";
        state.studioBg = saved.studioBg || "cream";
        state.showGuide = saved.showGuide !== undefined ? Boolean(saved.showGuide) : true;
        state.printMethod = saved.printMethod || "DTF Full Color";
        state.sides.front = { ...defaultSideState(), ...saved.sides.front };
        state.sides.back = { ...defaultSideState(), ...(saved.sides.back || {}) };
      } else {
        // Legacy format migration
        if (saved.product) state.product = saved.product;
        if (saved.color) state.color = saved.color;
        state.sides.front.text = saved.text || "";
        state.sides.front.textColor = saved.textColor || "#ffffff";
        state.sides.front.font = saved.font || "Arial, sans-serif";
        state.sides.front.scale = Number(saved.scale || 100);
        state.sides.front.artY = Number(saved.y || 48);
        state.sides.front.image = saved.image || "";
      }
    }

    // URL parameter override (?product=Hoodie+Custom)
    const params = new URLSearchParams(location.search);
    const paramProduct = params.get("product");
    if (paramProduct) {
      const select = byId("designProduct");
      const valid = Array.from(select.options).some((opt) => opt.value === paramProduct);
      if (valid && state.product !== paramProduct) {
        state.product = paramProduct;
        state.side = "front";
        state.printMethod = defaultPrintMethod(paramProduct);
      }
    }

    loadImageForSide("front", state.sides.front.image);
    loadImageForSide("back", state.sides.back.image);
  }

  function redrawAll() {
    syncUI();
    renderCanvas();
    saveState();
  }

  // Tab switching
  document.querySelectorAll("[data-studio-tab]").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      const target = tabBtn.dataset.studioTab;
      document.querySelectorAll("[data-studio-tab]").forEach((b) => {
        const active = b === tabBtn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll("[data-studio-pane]").forEach((pane) => {
        pane.hidden = pane.dataset.studioPane !== target;
      });
    });
  });

  function setZoom(enabled) {
    zoomed = enabled;
    const button = byId("zoomPrintArea");
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "Lihat produk utuh" : "Perbesar area cetak";
  }

  byId("zoomPrintArea").addEventListener("click", () => {
    setZoom(!zoomed);
    renderCanvas();
  });

  function defaultPrintMethod(product) {
    return product === "Mug Custom" || product === "Tumbler Custom" ? "Sublimasi / UV Print" : "DTF Full Color";
  }

  function selectProduct(product) {
    if (state.product !== product) {
      setZoom(false);
      state.side = "front";
      state.printMethod = defaultPrintMethod(product);
      state.product = product;
    }
    redrawAll();
  }

  document.querySelectorAll("[data-product-pill]").forEach((pill) => {
    pill.addEventListener("click", () => selectProduct(pill.dataset.productPill));
  });
  byId("designProduct").addEventListener("change", e => selectProduct(e.target.value));

  byId("designColor").addEventListener("input", (e) => {
    state.color = e.target.value;
    // Also sync state.product in case koleksiKaos.openStudio updated DOM directly
    selectProduct(byId("designProduct").value);
  });

  // Side toggle (Depan / Belakang)
  document.querySelectorAll("[data-side-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.side = btn.dataset.sideBtn;
      redrawAll();
    });
  });

  // Side-specific inputs
  const sideFieldBindings = [
    ["designText", "text", "value"],
    ["designSubText", "subText", "value"],
    ["designTextColor", "textColor", "value"],
    ["designFont", "font", "value"],
    ["designTextSize", "textSize", "number"],
    ["designTextSpacing", "textSpacing", "number"],
    ["designTextUppercase", "textUppercase", "checked"],
    ["designTextOutline", "textOutline", "checked"],
    ["designTextPos", "textPos", "value"],
    ["designTextX", "textX", "number"],
    ["designTextY", "textY", "number"],
    ["designScale", "scale", "number"],
    ["designArtX", "artX", "number"],
    ["designY", "artY", "number"],
    ["designArtRotate", "artRotate", "number"],
    ["designArtOpacity", "artOpacity", "number"]
  ];

  sideFieldBindings.forEach(([id, prop, mode]) => {
    const el = byId(id);
    if (!el) return;
    const handler = () => {
      const s = activeSide();
      if (mode === "checked") s[prop] = el.checked;
      else if (mode === "number") s[prop] = Number(el.value);
      else s[prop] = el.value;
      redrawAll();
    };
    el.addEventListener("input", handler);
    el.addEventListener("change", handler);
  });

  // Text color presets
  document.querySelectorAll("[data-text-color]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSide().textColor = btn.dataset.textColor;
      redrawAll();
    });
  });

  // Studio background & print guide
  document.querySelectorAll("[data-bg-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.studioBg = btn.dataset.bgBtn;
      redrawAll();
    });
  });

  byId("designShowGuide").addEventListener("change", (e) => {
    state.showGuide = e.target.checked;
    redrawAll();
  });

  byId("designPrintMethod").addEventListener("change", (e) => {
    state.printMethod = e.target.value;
    redrawAll();
  });

  // Quick position reset buttons
  byId("centerArtwork").addEventListener("click", () => {
    const s = activeSide();
    s.artX = 0;
    s.artY = 50;
    s.artRotate = 0;
    redrawAll();
    showToast("Posisi artwork dipusatkan");
  });

  byId("centerText").addEventListener("click", () => {
    const s = activeSide();
    s.textX = 0;
    s.textY = 50;
    redrawAll();
    showToast("Posisi teks dipusatkan");
  });

  // Artwork file upload + drag & drop
  function handleArtworkFile(file) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
      showToast("Gunakan file PNG, JPG, atau WEBP");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Ukuran gambar maksimal 5 MB");
      return;
    }
    const sideKey = activeSideKey();
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        loadedImages[sideKey] = img;
        state.sides[sideKey].image = event.target.result;
        redrawAll();
        showToast("Artwork berhasil dimuat");
      };
      img.onerror = () => showToast("File gambar tidak dapat dibaca");
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }

  byId("designArtwork").addEventListener("change", function () {
    const file = this.files[0];
    if (file) handleArtworkFile(file);
  });

  for (const uploadZone of [byId("studioUploadZone"), designCanvas.parentElement]) {
    ["dragenter", "dragover"].forEach((evt) => {
      uploadZone.addEventListener(evt, (e) => {
        e.preventDefault();
        uploadZone.classList.add("drag-over");
      });
    });
    ["dragleave", "drop"].forEach((evt) => {
      uploadZone.addEventListener(evt, (e) => {
        e.preventDefault();
        uploadZone.classList.remove("drag-over");
      });
    });
    uploadZone.addEventListener("drop", (e) => {
      const file = e.dataTransfer.files[0];
      if (file) handleArtworkFile(file);
    });
  }

  byId("hapus-artwork").addEventListener("click", () => {
    const sideKey = activeSideKey();
    loadedImages[sideKey] = null;
    state.sides[sideKey].image = "";
    byId("designArtwork").value = "";
    redrawAll();
    showToast("Artwork dihapus");
  });

  function canvasCoords(e) {
    const rect = designCanvas.getBoundingClientRect();
    const point = e.touches ? e.touches[0] : e;
    const x = ((point.clientX - rect.left) / rect.width) * designCanvas.width;
    const y = ((point.clientY - rect.top) / rect.height) * designCanvas.height;
    if (viewScale === 1) return { x, y };
    const area = printArea();
    return { x: area.cx + (x - 450) / viewScale, y: area.cy + (y - 380) / viewScale };
  }

  function hitBox(pt, box) {
    if (!box) return false;
    const dx = pt.x - box.cx;
    const dy = pt.y - box.cy;
    const cos = Math.cos(box.angle);
    const sin = Math.sin(box.angle);
    const padding = 6 / viewScale;
    return Math.abs(dx * cos + dy * sin) <= box.w / 2 + padding &&
      Math.abs(dy * cos - dx * sin) <= box.h / 2 + padding;
  }

  function startDrag(e) {
    const pt = canvasCoords(e);
    const text = hitBox(pt, lastTextBox);
    if (!text && !hitBox(pt, lastArtBox)) return;
    dragStart = { pt, text, box: text ? lastTextBox : lastArtBox };
    designCanvas.style.cursor = "grabbing";
    if (e.cancelable) e.preventDefault();
  }

  function moveDrag(e) {
    if (!dragStart && e.target !== designCanvas) return;
    const pt = canvasCoords(e);
    if (!dragStart) {
      designCanvas.style.cursor =
        hitBox(pt, lastArtBox) || hitBox(pt, lastTextBox) ? "grab" : "default";
      return;
    }
    const { box, text } = dragStart;
    const area = printArea();
    const s = activeSide();
    const x = box.cx - area.cx + pt.x - dragStart.pt.x;
    const y = box.cy - area.cy + pt.y - dragStart.pt.y;
    if (text) s.textPos = "free";
    const prefix = text ? "text" : "art";
    s[prefix + "X"] = clamp(Math.round(x), -160, 160);
    s[prefix + "Y"] = clamp(Math.round(50 + y * 100 / area.h), 0, 100);
    renderCanvas();
    if (e.cancelable) e.preventDefault();
  }

  function endDrag() {
    if (!dragStart) return;
    dragStart = null;
    designCanvas.style.cursor = "grab";
    syncUI();
    saveState();
  }

  designCanvas.addEventListener("mousedown", startDrag);
  window.addEventListener("mousemove", moveDrag);
  window.addEventListener("mouseup", endDrag);
  designCanvas.addEventListener("touchstart", startDrag, { passive: false });
  window.addEventListener("touchmove", moveDrag, { passive: false });
  window.addEventListener("touchend", endDrag);
  window.addEventListener("touchcancel", endDrag);
  window.addEventListener("blur", endDrag);

  // Reset, Download, Use Design
  byId("resetDesign").addEventListener("click", () => {
    setZoom(false);
    state = {
      product: state.product,
      color: "#1d708f",
      side: "front",
      studioBg: "cream",
      showGuide: true,
      printMethod: defaultPrintMethod(state.product),
      sides: {
        front: defaultSideState(),
        back: defaultSideState()
      }
    };
    loadedImages.front = null;
    loadedImages.back = null;
    byId("designArtwork").value = "";
    if (typeof koleksiKaos !== "undefined") {
      koleksiKaos.reset();
    }
    redrawAll();
    showToast("Desain direset ke pengaturan awal");
  });

  byId("downloadDesign").addEventListener("click", () => {
    renderCanvas(true);
    const link = document.createElement("a");
    const slug = state.product.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const sideSuffix = supportsBackSide(state.product) ? "-" + activeSideKey() : "";
    link.download = "MERCHORA-" + slug + sideSuffix + ".png";
    link.href = designCanvas.toDataURL("image/png");
    link.click();
    renderCanvas(false);
    showToast("Preview desain berhasil diunduh");
  });

  byId("useDesign").addEventListener("click", () => {
    renderCanvas(true);
    const previewData = designCanvas.toDataURL("image/jpeg", 0.82);
    renderCanvas(false);

    if (typeof setPendingDesignPreview === "function") {
      setPendingDesignPreview(previewData);
    }

    let colorVal = state.color;
    let sizeVal = "";
    if (state.product === "Kaos Custom" && typeof koleksiKaos !== "undefined") {
      const details = koleksiKaos.details();
      colorVal = details.color;
      sizeVal = details.label;
    } else {
      const match = GENERAL_SWATCHES.find((c) => c[1].toLowerCase() === state.color.toLowerCase());
      colorVal = match ? `${match[0]} (${state.color})` : state.color;
    }

    const f = state.sides.front;
    const b = state.sides.back;
    const notesParts = [`Metode cetak: ${state.printMethod}`];
    const frontText = [f.text.trim(), f.subText.trim()].filter(Boolean).join(" / ");
    const backText = [b.text.trim(), b.subText.trim()].filter(Boolean).join(" / ");
    if (frontText) notesParts.push(`Teks depan: "${frontText}"`);
    if (supportsBackSide(state.product) && (backText || b.image)) {
      notesParts.push(`Desain belakang: ${backText ? `"${backText}"` : "Artwork terpasang"}`);
    }

    openOrder(state.product, {
      color: colorVal,
      size: sizeVal,
      notes: notesParts.join(" · ")
    });
    showToast("Preview desain siap dilampirkan ke pesanan");
  });

  if (typeof koleksiKaos !== "undefined") {
    koleksiKaos.initialize();
  }
  const daftarKaos = byId("daftar-kaos");
  if (daftarKaos) {
    daftarKaos.addEventListener("click", (e) => {
      if (e.target.closest(".kaos-mulai")) {
        const produkTab = document.querySelector('[data-studio-tab="produk"]');
        if (produkTab) produkTab.click();
      }
    });
  }
  loadState();
  redrawAll();
})();
