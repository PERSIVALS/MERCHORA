const $ = (id) => document.getElementById(id);
const statuses = [
  "Pesanan diterima",
  "Menunggu konfirmasi harga",
  "Menunggu persetujuan desain",
  "Menunggu DP",
  "Dalam produksi",
  "Quality control",
  "Menunggu pelunasan",
  "Dalam pengiriman",
  "Selesai"
];
let orders = [];
let pendingDesignPreview = "";
try {
  orders = JSON.parse(localStorage.getItem("merchora_demo_orders") || "[]");
} catch (e) {
  orders = [];
}

function openOrder(product = "", prefill = null) {
  $("orderOverlay").classList.add("show");
  $("orderFormWrap").style.display = "block";
  $("orderSuccess").style.display = "none";
  if (product) $("productSelect").value = product;
  if (prefill && typeof prefill === "object") {
    if (prefill.color !== undefined) $("color").value = prefill.color;
    if (prefill.size !== undefined) $("size").value = prefill.size;
    if (prefill.notes !== undefined) $("notes").value = prefill.notes;
  }
  document.body.style.overflow = "hidden";
}

function setPendingDesignPreview(dataUrl) {
  pendingDesignPreview = dataUrl || "";
}

function openTracking(code = "") {
  $("trackingOverlay").classList.add("show");
  $("trackingCode").value = code;
  $("trackResult").style.display = "none";
  document.body.style.overflow = "hidden";
}

function openAdmin() {
  renderAdmin();
  $("adminOverlay").classList.add("show");
  document.body.style.overflow = "hidden";
}

function closeModal(id) {
  $(id).classList.remove("show");
  if (!document.querySelector(".overlay.show")) document.body.style.overflow = "";
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2400);
}

function persistOrders() {
  localStorage.setItem("merchora_demo_orders", JSON.stringify(orders));
}

function createCode() {
  let counter = Number(localStorage.getItem("merchora_code_counter") || "0");
  let code;
  do {
    counter = (counter + 1) % 1000000;
    code = "MER-" + String(counter).padStart(4, "0");
  } while (orders.some((o) => o.code === code));
  localStorage.setItem("merchora_code_counter", String(counter));
  return code;
}

if ($("orderForm")) {
  $("orderForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const fd = new FormData(this);
    const order = {
      code: createCode(),
      name: fd.get("name"),
      phone: fd.get("phone"),
      product: fd.get("product"),
      quantity: fd.get("quantity"),
      color: fd.get("color"),
      size: fd.get("size"),
      notes: fd.get("notes"),
      status: 0,
      created: new Date().toLocaleDateString("id-ID"),
      designPreview: pendingDesignPreview
    };
    const file = $("designFile").files[0];
    order.fileName = file ? file.name : "";
    orders.unshift(order);
    persistOrders();
    pendingDesignPreview = "";
    $("generatedCode").textContent = order.code;
    $("orderFormWrap").style.display = "none";
    $("orderSuccess").style.display = "block";
    this.reset();
    $("quantity").value = 20;
    $("fileName").textContent =
      "Format: PNG, JPG, PDF, atau SVG. File hanya dicatat pada prototype ini.";
  });
}

if ($("designFile")) {
  $("designFile").addEventListener("change", function () {
    $("fileName").textContent = this.files[0]
      ? "File dipilih: " + this.files[0].name
      : "Format: PNG, JPG, PDF, atau SVG.";
  });
}

if ($("trackingForm")) {
  $("trackingForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const code = $("trackingCode").value.trim().toUpperCase();
    const order = orders.find((o) => o.code.toUpperCase() === code);
    $("trackResult").style.display = "block";
    if (order) {
      $("trackOrderTitle").textContent = "Order " + order.code;
      $("trackOrderDesc").textContent =
        order.product + " · " + order.quantity + " pcs · " + order.name;
      const current = Math.max(
        0,
        Math.min(statuses.length - 1, Number(order.status) || 0)
      );
      $("trackSteps").innerHTML = statuses
        .map(
          (s, i) =>
            `<div class="track-line"><span class="dot ${
              i <= current ? "" : "pending"
            }"></span><span style="color:${
              i <= current ? "var(--merchora-teal)" : "var(--muted)"
            };font-weight:${i === current ? 900 : 600}">${s}${
              i === current ? " · Status saat ini" : ""
            }</span></div>`
        )
        .join("");
    } else {
      $("trackOrderTitle").textContent = "Nomor pesanan tidak ditemukan";
      $("trackOrderDesc").textContent =
        "Coba gunakan nomor pesanan yang dibuat dari formulir prototype ini.";
      $("trackSteps").innerHTML = "";
    }
  });
}

function renderAdmin() {
  if (!$("adminRows")) return;
  $("adminRows").innerHTML = orders
    .map(
      (o) =>
        `<tr><td><b>${escapeHtml(o.code)}</b><br><span style="color:#92958b">${escapeHtml(
          o.created
        )}</span></td><td>${escapeHtml(o.name)}</td><td>${escapeHtml(
          o.product
        )}</td><td>${escapeHtml(String(o.quantity))}</td><td>${
          o.designPreview
            ? `<button class="text-btn" data-design="${escapeHtml(o.code)}">Lihat</button>`
            : "—"
        }</td><td><select class="status-select" data-code="${escapeHtml(
          o.code
        )}">${statuses
          .map(
            (s, j) =>
              `<option value="${j}" ${
                Number(o.status) === j ? "selected" : ""
              }>${s}</option>`
          )
          .join("")}</select></td></tr>`
    )
    .join("");
  $("adminEmpty").style.display = orders.length ? "none" : "block";
}

if ($("adminRows")) {
  $("adminRows").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-design]");
    if (btn) viewDesign(btn.dataset.design);
  });
  $("adminRows").addEventListener("change", (e) => {
    const sel = e.target.closest("[data-code]");
    if (sel) updateStatus(sel.dataset.code, sel.value);
  });
}

function updateStatus(code, value) {
  const order = orders.find((o) => o.code === code);
  if (order) {
    order.status = Number(value);
    persistOrders();
    showToast("Status pesanan diperbarui");
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])
  );
}

function viewDesign(code) {
  const order = orders.find((o) => o.code === code);
  if (!order || !order.designPreview) {
    showToast("Preview desain tidak tersedia");
    return;
  }
  $("previewTitle").textContent = "Design preview · " + order.code;
  $("previewBody").innerHTML = `<div style="text-align:center"><img src="${escapeHtml(
    order.designPreview
  )}" alt="Preview desain ${escapeHtml(
    order.code
  )}" style="display:block;max-width:min(900px,100%);height:auto;margin:0 auto;border-radius:14px;box-shadow:0 12px 35px rgba(0,0,0,.12)"></div>`;
  $("previewOverlay").classList.add("show");
  document.body.style.overflow = "hidden";
}

document.querySelectorAll(".chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".chip").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const filter = btn.dataset.filter;
    document.querySelectorAll(".product-card").forEach((card) => {
      card.style.display =
        filter === "all" || card.dataset.category === filter ? "" : "none";
    });
  });
});

if ($("menuBtn")) {
  $("menuBtn").addEventListener("click", () =>
    $("navlinks").classList.toggle("open")
  );
}

document.querySelectorAll(".navlinks a").forEach((a) =>
  a.addEventListener("click", () => {
    if ($("navlinks")) $("navlinks").classList.remove("open");
  })
);

document.querySelectorAll(".overlay").forEach((overlay) => {
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal(overlay.id);
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document.querySelectorAll(".overlay.show").forEach((o) => closeModal(o.id));
  }
});

window.addEventListener("storage", (e) => {
  if (e.key === "merchora_demo_orders") {
    try {
      orders = JSON.parse(e.newValue || "[]");
    } catch (err) {
      orders = [];
    }
    renderAdmin();
  }
});
