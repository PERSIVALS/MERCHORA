const $ = (id) => document.getElementById(id);
let pendingDesignPreview = "";

function openOrder(product = "", prefill = null) {
  $("orderError").hidden = true;
  if (!prefill) pendingDesignPreview = "";
  $("orderNotice").textContent = pendingDesignPreview
    ? "Pratinjau dari Studio Desain sudah dilampirkan."
    : "Setelah mengirim pesanan, simpan kode untuk melacak statusnya.";
  if (location.protocol === "file:") {
    const link = document.createElement("a");
    link.href = localSite + (location.pathname.endsWith("studio.html") ? "studio.html" : "");
    link.textContent = "Buka MERCHORA di server lokal ↗";
    $("orderNotice").replaceChildren("Untuk memesan, nyalakan Laragon. ", link);
  }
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

const localSite = "http://localhost/merchora/";
const serviceHint = "Nyalakan Apache dan MySQL di Laragon, lalu buka " + localSite + " untuk memesan dan melacak pesanan.";
if (location.protocol === "file:") {
  document.querySelectorAll(".admin-link").forEach(link => link.href = localSite + "admin.html");
}

async function sendOrderRequest(action, data) {
  if (location.protocol === "file:") throw new Error(serviceHint);
  let response, result;
  try {
    response = await fetch("api.php?action=" + action, {
      method: "POST", body: data, headers: { "X-Merchora": "1" }
    });
    result = await response.json();
  } catch {
    throw new Error(serviceHint);
  }
  if (!response.ok) throw new Error(result.error || "Permintaan gagal. Silakan coba lagi.");
  return result;
}

$("orderForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  const button = this.querySelector("[type=submit]");
  if (button.disabled) return;
  button.disabled = true;
  $("orderError").hidden = true;
  try {
    const fd = new FormData(this);
    if ($("designFile").files[0]?.size > 5 * 1024 * 1024) throw new Error("Ukuran berkas maksimal 5 MB.");
    if (pendingDesignPreview) fd.set("preview", pendingDesignPreview);
    const order = await sendOrderRequest("create", fd);
    pendingDesignPreview = "";
    $("generatedCode").textContent = order.code;
    $("copyCode").textContent = "Salin kode";
    $("orderFormWrap").style.display = "none";
    $("orderSuccess").style.display = "block";
    this.reset();
    $("fileName").textContent = "PNG, JPG, PDF, atau SVG · Maksimal 5 MB";
  } catch (error) {
    $("orderError").textContent = error.message;
    $("orderError").hidden = false;
  } finally {
    button.disabled = false;
  }
});

$("copyCode").addEventListener("click", async function () {
  try {
    await navigator.clipboard.writeText($("generatedCode").textContent);
    this.textContent = "Kode disalin ✓";
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("generatedCode"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    this.textContent = "Pilih Salin pada perangkat";
  }
});

$("designFile").addEventListener("change", function () {
  $("fileName").textContent = this.files[0]?.name || "PNG, JPG, PDF, atau SVG · Maksimal 5 MB";
});

$("trackingForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  const button = this.querySelector("button");
  button.disabled = true;
  $("trackResult").style.display = "block";
  $("trackOrderTitle").textContent = "Mencari pesanan…";
  $("trackOrderDesc").textContent = "";
  $("trackSteps").replaceChildren();
  try {
    const data = new FormData();
    data.set("code", $("trackingCode").value);
    const {order, statuses} = await sendOrderRequest("track", data);
    $("trackOrderTitle").textContent = "Pesanan " + order.code;
    $("trackOrderDesc").textContent = order.product + " · " + order.quantity + " pcs";
    const cancelled = order.status === 9;
    statuses.forEach((status, i) => {
      if (cancelled !== (i === 9)) return;
      const step = document.createElement("div");
      step.className = "track-line";
      const dot = document.createElement("span");
      dot.className = "dot" + (i > order.status ? " pending" : "");
      const label = document.createElement(i === order.status ? "strong" : "span");
      label.textContent = status + (i === order.status ? " · Status saat ini" : "");
      step.append(dot, label);
      $("trackSteps").append(step);
    });
  } catch (error) {
    $("trackOrderTitle").textContent = "Pesanan belum bisa ditampilkan";
    $("trackOrderDesc").textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

const chips = document.querySelectorAll(".chip");
chips.forEach((btn) => {
  btn.setAttribute("aria-pressed", btn.classList.contains("active"));
  btn.addEventListener("click", () => {
    chips.forEach((chip) => {
      chip.classList.toggle("active", chip === btn);
      chip.setAttribute("aria-pressed", chip === btn);
    });
    const filter = btn.dataset.filter;
    document.querySelectorAll(".product-card").forEach((card) => {
      card.style.display =
        filter === "all" || card.dataset.category === filter ? "" : "none";
    });
  });
});

if ("IntersectionObserver" in window && matchMedia("(prefers-reduced-motion: no-preference)").matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("enter");
      observer.unobserve(entry.target);
    }
  });
  document.querySelectorAll(
    ".section-head, .product-card, .studio-launcher-box, .step, .feature-image, .feature-copy, .portfolio-grid img, .cta-box, .collection-banner"
  ).forEach((element) => observer.observe(element));
}

const menuButton = $("menuBtn");
const menu = $("navlinks");
function setMenuOpen(open) {
  menu.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", open);
  menuButton.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
}

if (menuButton && menu) {
  menuButton.addEventListener("click", (event) => {
    const open = !menu.classList.contains("open");
    setMenuOpen(open);
    if (open && event.detail === 0) menu.querySelector("a")?.focus();
  });
  document.addEventListener("focusin", (event) => {
    if (menu.classList.contains("open") && !menu.contains(event.target) && event.target !== menuButton) {
      setMenuOpen(false);
    }
  });
  document.addEventListener("click", (event) => {
    if (menu.classList.contains("open") && !menuButton.contains(event.target)) setMenuOpen(false);
  });
}

document.querySelectorAll(".overlay").forEach((overlay) => {
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal(overlay.id);
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (menu?.classList.contains("open")) {
      setMenuOpen(false);
      menuButton.focus();
    }
    document.querySelectorAll(".overlay.show").forEach((o) => closeModal(o.id));
  }
});
