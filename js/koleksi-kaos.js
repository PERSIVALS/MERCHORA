const koleksiKaos = (() => {
  const byId = id => document.getElementById(id);
  const draftKey = "merchora_model_kaos_v1";
  const models = [
    {
      id: "classic",
      name: "Classic Crew",
      fit: "reguler",
      detail: "Potongan reguler · Kerah bulat",
      colors: [
        ["Abu kabut", "#989e9b", "heather"],
        ["Hijau lumut", "#69816d", "heather"],
        ["Krem", "#e5d8bc", "polos"]
      ]
    },
    {
      id: "boxy",
      name: "Boxy Tee",
      fit: "boxy",
      detail: "Potongan lebar · Bahu turun",
      colors: [
        ["Biru batu", "#708395", "heather"],
        ["Arang", "#525459", "heather"],
        ["Hijau pinus", "#215640", "polos"]
      ]
    },
    {
      id: "ringer",
      name: "Ringer Tee",
      fit: "reguler",
      detail: "Kerah & ujung lengan kontras",
      colors: [
        ["Oat", "#c4b9a3", "heather"],
        ["Putih gading", "#eeeadb", "polos"],
        ["Terakota", "#b76951", "polos"]
      ]
    }
  ];
  const fabricName = value => value === "heather" ? "Heathered" : "Polos";
  const activeModel = () => models.find(model => model.id === byId("model-kaos").value) || models[0];
  const activeFabric = () => byId("corak-kaos").value;
  const fabricColors = model => model.colors.filter(color => color[2] === activeFabric());
  const colorInput = byId("designColor");

  // Ubin serat yang sama dipakai pada kartu koleksi dan pratinjau editor.
  const texture = document.createElement("canvas");
  texture.width = 137;
  texture.height = 121;
  const fibers = texture.getContext("2d");
  let seed = 137;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < 1400; index++) {
    fibers.fillStyle = index % 3 ? "#ffffff32" : "#11242c35";
    fibers.fillRect(random() * texture.width, random() * texture.height, 1 + random() * 4, .5 + random());
  }

  function drawShirt(ctx, model, color, fabric) {
    const extraWidth = model === "boxy" ? 29 : 0;
    const hem = model === "boxy" ? 578 : 608;
    const body = new Path2D();
    body.moveTo(391, 151);
    body.quadraticCurveTo(450, 173, 509, 151);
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
    body.quadraticCurveTo(350, 160, 391, 151);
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
      ctx.fillStyle = ctx.createPattern(texture, "repeat");
      ctx.fill(body);
    }

    const lighting = ctx.createLinearGradient(180, 240, 730, 280);
    lighting.addColorStop(0, "#14202c43");
    lighting.addColorStop(.18, "#ffffff26");
    lighting.addColorStop(.24, "#18263236");
    lighting.addColorStop(.36, "#ffffff28");
    lighting.addColorStop(.57, "#ffffff0b");
    lighting.addColorStop(.73, "#172a322f");
    lighting.addColorStop(.82, "#ffffff1a");
    lighting.addColorStop(1, "#14202c46");
    ctx.fillStyle = lighting;
    ctx.fill(body);

    ctx.beginPath();
    ctx.moveTo(306 - extraWidth, 183);
    ctx.quadraticCurveTo(329 - extraWidth, 272, 310 - extraWidth, 330);
    ctx.moveTo(594 + extraWidth, 183);
    ctx.quadraticCurveTo(571 + extraWidth, 275, 590 + extraWidth, 330);
    ctx.moveTo(311 - extraWidth, hem - 13);
    ctx.quadraticCurveTo(450, hem + 1, 589 + extraWidth, hem - 13);
    ctx.strokeStyle = "#26363c36";
    ctx.lineWidth = 3;
    ctx.stroke();

    const trim = model === "ringer" ? "#25453e" : "#2130384a";
    ctx.beginPath();
    ctx.moveTo(184 - extraWidth, 297);
    ctx.lineTo(259 - extraWidth, 376);
    ctx.moveTo(641 + extraWidth, 376);
    ctx.lineTo(716 + extraWidth, 297);
    ctx.strokeStyle = trim;
    ctx.lineWidth = model === "ringer" ? 16 : 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(450, 149, 59, 41, 0, 0, Math.PI);
    ctx.closePath();
    const collar = ctx.createLinearGradient(450, 145, 450, 192);
    collar.addColorStop(0, "#15242c99");
    collar.addColorStop(1, "#15242c3f");
    ctx.fillStyle = collar;
    ctx.fill();
    ctx.lineWidth = model === "ringer" ? 16 : 10;
    ctx.stroke();
    ctx.restore();
  }

  function swatch(color, groupName, onSelect) {
    const button = document.createElement("button");
    button.type = "button";
    button.title = color[0];
    button.setAttribute("aria-label", groupName + " – " + color[0]);
    button.style.setProperty("--warna", color[1]);
    button.addEventListener("click", onSelect);
    return button;
  }

  function createCard(model, colors, openStudio) {
    const card = document.createElement("article");
    card.className = "kaos-card";
    card.innerHTML = `
      <canvas width="580" height="390" aria-hidden="true"></canvas>
      <div class="kaos-info">
        <h3></h3>
        <p></p>
        <div class="kaos-warna" role="group"></div>
        <small aria-live="polite"></small>
        <button type="button" class="btn btn-primary kaos-mulai">Mulai desain <span aria-hidden="true">→</span></button>
      </div>`;
    card.querySelector("h3").textContent = model.name;
    card.querySelector("p").textContent = model.detail;

    const ctx = card.querySelector("canvas").getContext("2d");
    const swatches = card.querySelector(".kaos-warna");
    swatches.setAttribute("aria-label", "Warna " + model.name);
    const caption = card.querySelector("small");
    const start = card.querySelector(".kaos-mulai");
    start.setAttribute("aria-label", "Mulai desain " + model.name);
    let selected;
    const buttons = colors.map(color => swatch(color, model.name, () => select(color)));
    swatches.append(...buttons);

    function select(color) {
      selected = color;
      ctx.resetTransform();
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.setTransform(.745, 0, 0, .745, -45, -89);
      drawShirt(ctx, model.id, color[1], color[2]);
      caption.textContent = color[0] + " · " + fabricName(color[2]);
      buttons.forEach((button, index) => {
        button.setAttribute("aria-pressed", colors[index] === selected);
      });
    }

    select(colors[0]);
    start.addEventListener("click", () => openStudio(model, selected));
    return card;
  }

  function save() {
    try {
      localStorage.setItem(draftKey, JSON.stringify({
        model: activeModel().id,
        corak: activeFabric()
      }));
    } catch {
      // Studio tetap dapat dipakai saat penyimpanan browser penuh.
    }
  }

  function updateEditor() {
    const model = activeModel();
    const color = colorInput.value;
    const isShirt = byId("designProduct").value === "Kaos Custom";
    const palette = byId("palet-kaos");
    byId("opsi-model-kaos").hidden = !isShirt;
    palette.hidden = !isShirt;

    const paletteKey = model.id + "-" + activeFabric();
    if (palette.dataset.key !== paletteKey) {
      const buttons = fabricColors(model).map(option => {
        const button = swatch(option, model.name, () => {
          colorInput.value = option[1];
          colorInput.dispatchEvent(new Event("input", { bubbles: true }));
        });
        button.dataset.color = option[1];
        return button;
      });
      palette.replaceChildren(...buttons);
      palette.dataset.key = paletteKey;
    }
    for (const button of palette.children) {
      button.setAttribute("aria-pressed", color === button.dataset.color);
    }
    const option = isShirt && fabricColors(model).find(item => item[1] === color);
    byId("studio-color-name").textContent = option ? option[0] : color;
  }

  function initialize() {
    const modelSelect = byId("model-kaos");
    const fabricSelect = byId("corak-kaos");
    models.forEach(model => modelSelect.add(new Option(model.name, model.id)));
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) || "{}");
      if (models.some(model => model.id === draft?.model)) modelSelect.value = draft.model;
      if (draft?.corak === "heather") fabricSelect.value = "heather";
    } catch {
      // Gunakan model dan corak awal jika draf lama tidak bisa dibaca.
    }

    for (const control of [modelSelect, fabricSelect]) {
      control.addEventListener("change", () => {
        const colors = fabricColors(activeModel());
        if (!colors.some(option => option[1] === colorInput.value)) colorInput.value = colors[0][1];
        save();
        colorInput.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }

    function openStudio(model, color) {
      byId("designProduct").value = "Kaos Custom";
      modelSelect.value = model.id;
      fabricSelect.value = color[2];
      colorInput.value = color[1];
      save();
      colorInput.dispatchEvent(new Event("input", { bubbles: true }));
      location.hash = "studio";
      modelSelect.focus({ preventScroll: true });
    }

    const filters = byId("koleksi-kaos");
    const sort = byId("urut-kaos");
    const grid = byId("daftar-kaos");
    const tags = byId("filter-aktif");
    const radio = (name, value) => filters.querySelector(`[name="${name}"][value="${value}"]`);
    const checked = name => filters.querySelector(`[name="${name}"]:checked`).value;

    function render(focusFilter) {
      const fabric = checked("filter-corak");
      const fit = checked("filter-potongan");
      const sorted = sort.value === "nama"
        ? [...models].sort((a, b) => a.name.localeCompare(b.name, "id"))
        : models;
      const cards = [];
      for (const model of sorted) {
        if (fit !== "semua" && fit !== model.fit) continue;
        const colors = model.colors.filter(option => fabric === "semua" || option[2] === fabric);
        if (colors.length) cards.push(createCard(model, colors, openStudio));
      }
      grid.replaceChildren(...cards);
      byId("jumlah-model").textContent = cards.length + " model";
      byId("kaos-kosong").hidden = cards.length > 0;
      tags.replaceChildren();

      const active = [
        ["filter-corak", fabric, fabricName(fabric)],
        ["filter-potongan", fit, fit === "boxy" ? "Boxy" : "Reguler"]
      ];
      for (const [name, value, label] of active) {
        if (value === "semua") continue;
        const tag = document.createElement("button");
        tag.type = "button";
        tag.className = "filter-tag";
        tag.textContent = label + " ×";
        tag.setAttribute("aria-label", "Hapus filter " + label);
        tag.addEventListener("click", () => {
          radio(name, "semua").checked = true;
          render(name);
        });
        tags.append(tag);
      }

      if (focusFilter) radio(focusFilter, "semua").focus({ preventScroll: true });
    }

    filters.addEventListener("change", () => render());
    byId("reset-filter-kaos").addEventListener("click", () => {
      radio("filter-corak", "semua").checked = true;
      radio("filter-potongan", "semua").checked = true;
      sort.value = "rekomendasi";
      render();
    });
    render();
  }

  return {
    initialize,
    updateEditor,
    draw(ctx, color) {
      drawShirt(ctx, activeModel().id, color, activeFabric());
    },
    reset() {
      byId("model-kaos").value = models[0].id;
      byId("corak-kaos").value = "polos";
      save();
    },
    details() {
      const model = activeModel();
      const color = colorInput.value;
      const option = fabricColors(model).find(item => item[1] === color);
      return {
        label: model.name + " · " + fabricName(activeFabric()),
        color: option ? option[0] + " (" + color + ")" : color
      };
    }
  };
})();
