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
    cream: { fill: "#f4ead6", ring: "#ffffff66", inner: "#1d708f12", shadow: "rgba(35,49,39,.13)", guide: "#ffffffb3" },
    light: { fill: "#f7fafb", ring: "#ffffff", inner: "#1d708f0d", shadow: "rgba(25,49,62,.10)", guide: "#1d708f66" },
    gray: { fill: "#e4eaed", ring: "#ffffff88", inner: "#19313e0f", shadow: "rgba(25,49,62,.14)", guide: "#19313e66" },
    dark: { fill: "#182832", ring: "#ffffff12", inner: "#1d708f24", shadow: "rgba(0,0,0,.38)", guide: "#ffffff88" }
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
      textY: 58,
      scale: 100,
      artX: 0,
      artY: 48,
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
  let dragTarget = null;
  let dragStart = null;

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

  function drawMerchBase(product, color, sideKey) {
    const ctx = designCtx;
    if (product === "Kaos Custom" && typeof koleksiKaos !== "undefined") {
      if (sideKey === "back") {
        const modelEl = byId("model-kaos");
        const fabricEl = byId("corak-kaos");
        drawShirtBack(
          ctx,
          modelEl ? modelEl.value : "classic",
          color,
          fabricEl ? fabricEl.value : "polos"
        );
      } else {
        koleksiKaos.draw(ctx, color);
      }
      return;
    }

    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = 12;
    ctx.strokeStyle = "#263c30";
    const gradient = ctx.createLinearGradient(250, 170, 650, 620);
    gradient.addColorStop(0, "#ffffff22");
    gradient.addColorStop(0.48, color);
    gradient.addColorStop(1, "#00000020");
    ctx.fillStyle = gradient;

    if (product === "Hoodie Custom") {
      ctx.beginPath();
      ctx.moveTo(350, 165);
      ctx.lineTo(270, 205);
      ctx.lineTo(160, 330);
      ctx.lineTo(260, 390);
      ctx.lineTo(315, 325);
      ctx.lineTo(315, 610);
      ctx.lineTo(585, 610);
      ctx.lineTo(585, 325);
      ctx.lineTo(640, 390);
      ctx.lineTo(740, 330);
      ctx.lineTo(630, 205);
      ctx.lineTo(550, 165);
      ctx.lineTo(505, 205);
      ctx.lineTo(395, 205);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (sideKey === "back") {
        // Back hood resting across upper back
        ctx.beginPath();
        ctx.moveTo(365, 170);
        ctx.quadraticCurveTo(450, 92, 535, 170);
        ctx.quadraticCurveTo(518, 255, 450, 265);
        ctx.quadraticCurveTo(382, 255, 365, 170);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(365, 174);
        ctx.quadraticCurveTo(450, 70, 535, 174);
        ctx.lineTo(510, 250);
        ctx.quadraticCurveTo(450, 290, 390, 250);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(420, 235);
        ctx.lineTo(405, 305);
        ctx.moveTo(480, 235);
        ctx.lineTo(495, 305);
        ctx.strokeStyle = "#f5ebd4";
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.fillStyle = "#ffffff18";
        roundedRect(ctx, 365, 445, 170, 95, 20);
        ctx.fill();
        ctx.strokeStyle = "#263c30";
        ctx.lineWidth = 8;
        ctx.stroke();
      }
    } else if (product === "Tote Bag Custom") {
      ctx.beginPath();
      ctx.moveTo(310, 260);
      ctx.lineTo(590, 260);
      ctx.lineTo(625, 625);
      ctx.lineTo(275, 625);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(365, 275);
      ctx.lineTo(365, 195);
      ctx.quadraticCurveTo(365, 110, 450, 110);
      ctx.quadraticCurveTo(535, 110, 535, 195);
      ctx.lineTo(535, 275);
      ctx.strokeStyle = "#263c30";
      ctx.lineWidth = 24;
      ctx.stroke();
      ctx.strokeStyle = "#ffffff55";
      ctx.lineWidth = 8;
      ctx.stroke();
    } else if (product === "Mug Custom") {
      ctx.beginPath();
      ctx.ellipse(610, 405, 90, 120, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#263c30";
      ctx.lineWidth = 28;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(610, 405, 90, 120, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#f4ead6";
      ctx.lineWidth = 12;
      ctx.stroke();
      roundedRect(ctx, 260, 250, 350, 310, 36);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(435, 252, 175, 24, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff88";
      ctx.fill();
      ctx.stroke();
    } else {
      // Tumbler Custom
      roundedRect(ctx, 355, 165, 190, 70, 18);
      ctx.fillStyle = "#202b25";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(350, 225);
      ctx.lineTo(550, 225);
      ctx.lineTo(520, 625);
      ctx.lineTo(380, 625);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(365, 245);
      ctx.lineTo(535, 245);
      ctx.strokeStyle = "#ffffff66";
      ctx.lineWidth = 7;
      ctx.stroke();
    }
    ctx.restore();
  }

  function printAreaMetrics(product, sideKey) {
    if (product === "Tumbler Custom") {
      return { cx: 450, cy: 405, w: 145, h: 250 };
    }
    if (product === "Mug Custom") {
      return { cx: 435, cy: 405, w: 230, h: 205 };
    }
    if (product === "Tote Bag Custom") {
      return { cx: 450, cy: 440, w: 245, h: 250 };
    }
    if (product === "Hoodie Custom") {
      return sideKey === "back"
        ? { cx: 450, cy: 415, w: 230, h: 255 }
        : { cx: 450, cy: 360, w: 210, h: 175 };
    }
    // Kaos Custom
    return sideKey === "back"
      ? { cx: 450, cy: 385, w: 230, h: 270 }
      : { cx: 450, cy: 390, w: 230, h: 265 };
  }

  function drawSpacedText(ctx, text, x, y, spacing, maxWidth, stroke) {
    if (!spacing) {
      if (stroke) ctx.strokeText(text, x, y, maxWidth);
      ctx.fillText(text, x, y, maxWidth);
      return ctx.measureText(text).width;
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
    return Math.min(totalW, maxWidth);
  }

  function renderCanvas(forceHideGuide = false) {
    const ctx = designCtx;
    const product = state.product;
    const sideKey = activeSideKey();
    const s = state.sides[sideKey];
    const bg = STUDIO_BACKGROUNDS[state.studioBg] || STUDIO_BACKGROUNDS.cream;
    const area = printAreaMetrics(product, sideKey);

    ctx.clearRect(0, 0, 900, 760);
    ctx.fillStyle = bg.fill;
    ctx.fillRect(0, 0, 900, 760);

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
    ctx.ellipse(450, 660, 230, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    drawMerchBase(product, state.color, sideKey);

    if (state.showGuide && !forceHideGuide) {
      ctx.save();
      ctx.strokeStyle = bg.guide;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 8]);
      roundedRect(ctx, area.cx - area.w / 2, area.cy - area.h / 2, area.w, area.h, 12);
      ctx.stroke();
      ctx.restore();
    }

    const scale = Number(s.scale) / 100;
    const artCenterX = area.cx + Number(s.artX);
    const artCenterY = area.cy + ((Number(s.artY) - 50) / 50) * (area.h * 0.45);
    const maxArtW = area.w * 0.78 * scale;
    const maxArtH = area.h * 0.62 * scale;
    const img = loadedImages[sideKey];

    lastArtBox = null;
    if (img) {
      const ratio = Math.min(maxArtW / img.width, maxArtH / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      ctx.save();
      ctx.globalAlpha = Math.max(0.2, Math.min(1, Number(s.artOpacity) / 100));
      ctx.translate(artCenterX, artCenterY);
      ctx.rotate((Number(s.artRotate) * Math.PI) / 180);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
      lastArtBox = { x: artCenterX - w / 2, y: artCenterY - h / 2, w, h };
    }

    const rawMain = (s.text || "").trim();
    const rawSub = (s.subText || "").trim();
    const mainText = s.textUppercase ? rawMain.toUpperCase() : rawMain;
    const subText = s.textUppercase ? rawSub.toUpperCase() : rawSub;

    if (!img && !mainText && !subText) {
      ctx.save();
      ctx.fillStyle = "#ffffffd9";
      ctx.font = "900 32px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "#00000030";
      ctx.shadowBlur = 4;
      ctx.fillText("YOUR DESIGN", area.cx, area.cy, area.w * 0.9);
      ctx.restore();
    }

    lastTextBox = null;
    if (mainText || subText) {
      ctx.save();
      const maxTextW = product === "Tumbler Custom" ? 140 : area.w * 1.15;
      const fontSize = Math.max(18, Math.min(64, Number(s.textSize)));
      const subSize = Math.max(12, Math.round(fontSize * 0.48));
      const spacing = Number(s.textSpacing) || 0;

      let tx = area.cx;
      let ty = area.cy;

      if (s.textPos === "free") {
        tx = area.cx + Number(s.textX);
        ty = area.cy + ((Number(s.textY) - 50) / 50) * (area.h * 0.52);
      } else if (s.textPos === "above") {
        tx = artCenterX + Number(s.textX);
        const offset = img ? (lastArtBox.h / 2 + fontSize * 0.85) : 0;
        ty = artCenterY - offset;
      } else {
        // below
        tx = artCenterX + Number(s.textX);
        const offset = img ? (lastArtBox.h / 2 + fontSize * 0.85) : 0;
        ty = artCenterY + offset;
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = s.textColor;
      ctx.strokeStyle = "#00000033";
      ctx.lineWidth = Math.max(3, fontSize * 0.12);
      ctx.shadowColor = "#00000038";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;

      let measuredW = 0;
      if (mainText) {
        ctx.font = `900 ${fontSize}px ${s.font}`;
        measuredW = drawSpacedText(ctx, mainText, tx, ty, spacing, maxTextW, s.textOutline);
      }
      if (subText) {
        const subY = mainText ? ty + fontSize * 0.82 : ty;
        ctx.font = `700 ${subSize}px ${s.font}`;
        ctx.lineWidth = Math.max(2, subSize * 0.12);
        const subW = drawSpacedText(ctx, subText, tx, subY, Math.max(0, spacing * 0.6), maxTextW, s.textOutline);
        measuredW = Math.max(measuredW, subW);
      }

      const boxH = (mainText ? fontSize : 0) + (subText ? subSize * 1.2 : 0) + 14;
      const boxW = Math.max(90, Math.min(maxTextW, measuredW || 120)) + 20;
      lastTextBox = { x: tx - boxW / 2, y: ty - fontSize * 0.55, w: boxW, h: boxH };
      ctx.restore();
    }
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
    byId("designTextX").value = s.textX;
    byId("designTextY").value = s.textY;
    byId("freeTextControls").hidden = s.textPos !== "free";

    byId("designScale").value = s.scale;
    byId("designArtX").value = s.artX;
    byId("designY").value = s.artY;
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
    byId("designArtXValue").textContent = s.artX === 0 ? "Tengah" : (s.artX > 0 ? `+${s.artX}` : `${s.artX}`);
    byId("designYValue").textContent = s.artY < 43 ? "Atas" : s.artY > 57 ? "Bawah" : "Tengah";
    byId("designArtRotateValue").textContent = s.artRotate + "°";
    byId("designArtOpacityValue").textContent = s.artOpacity + "%";
    byId("designTextSizeValue").textContent = s.textSize + "px";
    byId("designTextSpacingValue").textContent = s.textSpacing + "px";
    byId("designTextXValue").textContent = s.textX === 0 ? "Tengah" : (s.textX > 0 ? `+${s.textX}` : `${s.textX}`);
    byId("designTextYValue").textContent = s.textY < 43 ? "Atas" : s.textY > 57 ? "Bawah" : "Tengah";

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
      if (valid) state.product = paramProduct;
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

  // Product pills & dropdown
  document.querySelectorAll("[data-product-pill]").forEach((pill) => {
    pill.addEventListener("click", () => {
      state.product = pill.dataset.productPill;
      redrawAll();
    });
  });

  byId("designProduct").addEventListener("change", (e) => {
    state.product = e.target.value;
    redrawAll();
  });

  byId("designColor").addEventListener("input", (e) => {
    state.color = e.target.value;
    // Also sync state.product in case koleksiKaos.openStudio updated DOM directly
    state.product = byId("designProduct").value;
    redrawAll();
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
    s.artY = 48;
    s.artRotate = 0;
    redrawAll();
    showToast("Posisi artwork dipusatkan");
  });

  byId("centerText").addEventListener("click", () => {
    const s = activeSide();
    s.textX = 0;
    s.textY = 58;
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
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const sideKey = activeSideKey();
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

  const uploadZone = byId("studioUploadZone");
  if (uploadZone) {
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

  // Canvas direct drag-to-position interaction
  function canvasCoords(e) {
    const rect = designCanvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * designCanvas.width,
      y: ((clientY - rect.top) / rect.height) * designCanvas.height
    };
  }

  function hitBox(pt, box) {
    return box && pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h;
  }

  function startDrag(e) {
    const pt = canvasCoords(e);
    const s = activeSide();
    if (hitBox(pt, lastTextBox) && s.textPos === "free") {
      dragTarget = "text";
      dragStart = { pt, origX: s.textX, origY: s.textY };
    } else if (hitBox(pt, lastArtBox)) {
      dragTarget = "art";
      dragStart = { pt, origX: s.artX, origY: s.artY };
    } else if (hitBox(pt, lastTextBox)) {
      dragTarget = "text";
      s.textPos = "free";
      dragStart = { pt, origX: s.textX, origY: s.textY };
    } else {
      return;
    }
    designCanvas.style.cursor = "grabbing";
    if (e.cancelable) e.preventDefault();
  }

  function moveDrag(e) {
    const pt = canvasCoords(e);
    if (!dragTarget) {
      designCanvas.style.cursor =
        hitBox(pt, lastArtBox) || hitBox(pt, lastTextBox) ? "grab" : "default";
      return;
    }
    const dx = pt.x - dragStart.pt.x;
    const dy = pt.y - dragStart.pt.y;
    const area = printAreaMetrics(state.product, activeSideKey());
    const s = activeSide();

    if (dragTarget === "art") {
      s.artX = Math.max(-100, Math.min(100, Math.round(dragStart.origX + dx)));
      const yDelta = (dy / (area.h * 0.45)) * 50;
      s.artY = Math.max(25, Math.min(75, Math.round(dragStart.origY + yDelta)));
    } else if (dragTarget === "text") {
      s.textX = Math.max(-120, Math.min(120, Math.round(dragStart.origX + dx)));
      const yDelta = (dy / (area.h * 0.52)) * 50;
      s.textY = Math.max(20, Math.min(82, Math.round(dragStart.origY + yDelta)));
    }
    redrawAll();
    if (e.cancelable) e.preventDefault();
  }

  function endDrag() {
    if (!dragTarget) return;
    dragTarget = null;
    dragStart = null;
    designCanvas.style.cursor = "grab";
  }

  designCanvas.addEventListener("mousedown", startDrag);
  window.addEventListener("mousemove", moveDrag);
  window.addEventListener("mouseup", endDrag);
  designCanvas.addEventListener("touchstart", startDrag, { passive: false });
  window.addEventListener("touchmove", moveDrag, { passive: false });
  window.addEventListener("touchend", endDrag);

  // Reset, Download, Use Design
  byId("resetDesign").addEventListener("click", () => {
    state = {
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
    if (f.text.trim()) notesParts.push(`Teks depan: "${f.text.trim()}"`);
    if (supportsBackSide(state.product) && (b.text.trim() || b.image)) {
      notesParts.push(`Desain belakang: ${b.text.trim() ? `"${b.text.trim()}"` : "Artwork terpasang"}`);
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
