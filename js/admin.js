"use strict";
const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch =>
  ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[ch]));
const fmt = n => Number(n).toLocaleString("id-ID");
const money = n => "Rp" + fmt(n);
const date = (s, time = false) => new Date(s.replace(" ", "T") + "+07:00").toLocaleString("id-ID", {
  day:"numeric", month:"short", year:"numeric", timeZone:"Asia/Jakarta",
  ...(time ? {hour:"2-digit", minute:"2-digit"} : {})
});
const paths = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  bag: "M4 7h16l1 14H3L4 7ZM8 10V6a4 4 0 0 1 8 0v4",
  users: "M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17 4a3 3 0 0 1 0 6m1 4q4 1 4 6",
  settings: "M4 5h5m4 0h7M4 12h10m4 0h2M4 19h2m4 0h10M9 3v4m6 3v4m-9 3v4",
  external:"M14 3h7v7M21 3 10 14M10 4H4a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1v-6",
  logout:"M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5",
  refresh:"M21 4v6h-6M3 20v-6h6M4 9a9 9 0 0 1 17 1M3 14a9 9 0 0 0 17 1",
  calendar:"M3 5h18v16H3zM7 3v4m10-4v4M3 10h18",
  plus:"M12 4v16M4 12h16", menu:"M3 6h18M3 12h18M3 18h18",
  download:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  search:"M18 10a7.5 7.5 0 1 0-15 0 7.5 7.5 0 0 0 15 0Zm-2 6 5 5",
  close:"M5 5l14 14M19 5 5 19", left:"M15 5l-7 7 7 7", right:"M9 5l7 7-7 7",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  box:"M12 2 3 7v10l9 5 9-5V7L12 2Zm0 20V12L3 7m9 5 9-5M8 5l9 5",
  check:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 12l3 3 5-6",
  edit:"M4 16 17 3l4 4-13 13-5 1 1-5ZM14 6l4 4M12 21h9",
  trash:"M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  wallet:"M20 7H5a2 2 0 0 1 0-4h13v4M3 5v15h17V7M20 11h-6v5h6"
};
function icon(name) {
  return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
document.querySelectorAll("[data-icon]").forEach(el=>el.insertAdjacentHTML("afterbegin",icon(el.dataset.icon)));
const pages = {
  dashboard:["Dashboard","Ringkasan aktivitas toko dan pesanan terbaru."],
  orders:["Pesanan","Kelola detail pesanan, pembayaran, dan status produksi."],
  customers:["Pelanggan","Riwayat pembelian berdasarkan nomor WhatsApp."],
  account:["Akun admin","Perbarui profil dan akses masuk ke dashboard."]
};
let session, page, current = 1, phone = "", requestId = 0, searchTimer, toastTimer;
const filters = $("filters");
const modal = $("modal");

function message(el, text = "") {
  el.textContent = text;
  el.hidden = !text;
}
function toast(text) {
  clearTimeout(toastTimer);
  $("toast").textContent = text;
  $("toast").classList.add("show");
  toastTimer = setTimeout(()=>$("toast").classList.remove("show"), 2700);
}
async function api(action, form) {
  const headers = {"X-Merchora":"1"};
  if (session) headers["X-CSRF-Token"] = session.csrf;
  let response, data;
  try {
    response = await fetch("api.php?action="+action,{method:form?"POST":"GET",headers,body:form});
    data = await response.json();
  } catch {
    throw new Error("Nyalakan Apache dan MySQL di Laragon, lalu buka http://localhost/merchora/admin.html.");
  }
  if (!response.ok) {
    if (response.status===401 && session?.admin) await boot();
    throw new Error(data.error || "Permintaan gagal.");
  }
  return data;
}
function options(values, selected, numeric = false) {
  return values.map((label,i)=>{
    const value = numeric ? i : label;
    return `<option value="${esc(value)}" ${value===selected?"selected":""}>${esc(label)}</option>`;
  }).join("");
}
function profile() {
  document.querySelectorAll(".admin-name").forEach(el=>el.textContent=session.admin.name);
  const initials=session.admin.name.split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase();
  document.querySelectorAll(".avatar").forEach(el=>el.textContent=initials);
}
async function boot() {
  requestId++;
  modal.close();
  $("workspace").hidden = true;
  $("auth").hidden = true;
  try {
    session = await api("session");
    if (!session.admin) {
      const setup = session.setup;
      $("auth").hidden = false;
      $("authTitle").textContent = setup ? "Buat akun admin" : "Selamat datang";
      $("authHint").textContent = setup ? "Daftarkan akun pertama untuk mengelola toko ini." : "Masuk untuk mengelola pesanan MERCHORA.";
      $("setupName").hidden = !setup;
      $("login").elements.name.required = setup;
      $("login").elements.password.autocomplete = setup ? "new-password" : "current-password";
      $("login").querySelector("button").textContent = setup ? "Buat akun dan masuk →" : "Masuk →";
      $("login").hidden = false;
      return;
    }
    $("workspace").hidden = false;
    profile();
    filters.elements.status.innerHTML = '<option value="">Semua status</option><option value="active">Dalam proses</option>'+options(session.statuses,null,true);
    filters.elements.product.innerHTML = '<option value="">Semua produk</option>'+options(session.products);
    navigate();
  } catch(error) {
    $("auth").hidden = false;
    $("authTitle").textContent = "Server belum tersedia";
    $("authHint").textContent = error.message;
    $("login").hidden = true;
  }
}
async function submit(form, action, success) {
  const error = form.querySelector(".form-error");
  const button = form.querySelector('button:not([type="button"])');
  message(error);
  button.disabled = true;
  try { await success(await api(action,new FormData(form))); }
  catch (e) { message(error,e.message); }
  finally { button.disabled = false; }
}
$("login").onsubmit = e=>{
  e.preventDefault();
  submit(e.target,session.setup?"setup":"login",async ()=>{
    e.target.reset();
    await boot();
  });
};
$("accountForm").onsubmit = e=>{
  e.preventDefault();
  submit(e.target,"account",data=>{
    session=data;
    profile();
    navigate();
    toast("Profil admin diperbarui");
  });
};
$("logout").onclick = async ()=>{
  try {
    await api("logout",new FormData());
    location.replace("admin.html");
  } catch(e) { toast(e.message); }
};
function menu(open) {
  $("sidebar").classList.toggle("open",open);
  $("scrim").hidden=!open;
  $("menu").setAttribute("aria-expanded",String(open));
}
$("menu").onclick=()=>menu(true);
$("scrim").onclick=()=>menu(false);
$("sidebar").onclick=()=>menu(false);
document.addEventListener("keydown",e=>{ if(e.key==="Escape") menu(false); });

function navigate() {
  if (!session?.admin) return;
  clearTimeout(searchTimer);
  modal.close();
  const [route,query] = location.hash.slice(1).split("?");
  page = Object.hasOwn(pages,route) ? route : "dashboard";
  const params = new URLSearchParams(query);
  current=1;
  phone = page==="orders" ? params.get("phone")||"" : "";
  for(const el of filters.elements) {
    if(el.name) el.value = el.name==="sort"?"new":"";
  }
  if (params.has("status")) filters.elements.status.value=params.get("status");
  document.querySelectorAll("aside nav a").forEach(a=>a.classList.toggle("selected",a.hash==="#"+page));
  $("title").textContent = $("breadcrumb").textContent = pages[page][0];
  document.title = pages[page][0]+" | MERCHORA Admin";
  $("subtitle").textContent = pages[page][1];
  $("today").innerHTML = icon("calendar")+new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"});
  $("newOrder").hidden = page==="account";
  $("account").hidden = page!=="account";
  $("dashboard").hidden = page!=="dashboard";
  $("records").hidden = page==="account";
  $("allOrders").hidden = page!=="dashboard";
  $("export").hidden = page!=="orders";
  filters.hidden = page==="dashboard";
  $("orderFilters").hidden = page!=="orders";
  $("tableTitle").textContent = page==="customers"?"Daftar pelanggan":page==="orders"?"Daftar pesanan":"Pesanan terbaru";
  filters.elements.q.placeholder = page==="customers"?"Cari nama atau WhatsApp":"Cari kode, nama, atau WA";
  $("pagination").hidden = $("filterSummary").hidden = true;
  $("listing").replaceChildren();
  if (page==="account") {
    const f=$("accountForm");
    f.reset();
    message(f.querySelector(".form-error"));
    f.elements.name.value=session.admin.name;
    f.elements.email.value=session.admin.email;
  }
  window.scrollTo({top:0,behavior:"instant"});
  load();
}
window.addEventListener("hashchange",navigate);
document.addEventListener("visibilitychange",()=>{
  if (!document.hidden && session?.admin && page!=="account" && !modal.open) load();
});
function refresh() { current=1; load(); }
filters.onsubmit=e=>{e.preventDefault();refresh();};
filters.oninput=e=>{
  clearTimeout(searchTimer);
  if(e.target.name==="q") phone="";
  searchTimer=setTimeout(refresh,e.target.name==="q"?270:0);
};
filters.onreset=e=>{
  e.preventDefault();
  if (location.hash.includes("?")) location.hash=page;
  else navigate();
};
$("days").onchange=refresh;
$("prev").onclick=()=>{current--;load();};
$("next").onclick=()=>{current++;load();};
$("reload").onclick=()=>page==="account"?boot():load();
function statusBadge(n) {
  const tone = n===9?"red":n===8?"green":n===0?"blue":n<4||n===6?"gold":"purple";
  return `<span class="badge ${tone}">${esc(session.statuses[n])}</span>`;
}
function empty(title, hint) {
  return `<div class="empty">${icon("box")}<strong>${title}</strong><small>${hint}</small></div>`;
}
function orderTable(rows) {
  if (!rows.length) return empty("Belum ada pesanan",page==="dashboard"?"Pesanan baru akan muncul di sini.":"Coba ubah filter atau tambahkan pesanan.");
  return `<table><thead><tr><th>Nomor pesanan</th><th>Pelanggan</th><th>Produk</th><th>Nilai</th><th>Status</th><th>Aksi</th></tr></thead><tbody>`+
    rows.map(o=>`<tr>
      <td><button class="code" data-detail="${o.id}">${esc(o.code)}</button><small>${date(o.created_at)}</small></td>
      <td><strong>${esc(o.name)}</strong><small>+${esc(o.phone)}</small></td>
      <td>${esc(o.product)}<small>${fmt(o.quantity)} pcs</small></td>
      <td>${o.total?money(o.total):"—"}<small>${o.status===9?"Dibatalkan":!o.total?"Belum ditentukan":o.total===o.paid?"Lunas":o.paid?"Sebagian":"Belum dibayar"}</small></td>
      <td>${statusBadge(o.status)}</td>
      <td><div class="actions"><button class="square" data-edit="${o.id}" title="Edit pesanan" aria-label="Edit pesanan">${icon("edit")}</button>
        <button class="square" data-detail="${o.id}" title="Detail pesanan" aria-label="Detail pesanan">${icon("right")}</button></div></td>
    </tr>`).join("")+"</tbody></table>";
}
function customerTable(rows) {
  if (!rows.length) return empty("Belum ada pelanggan","Data pelanggan diambil dari pesanan yang masuk.");
  return `<table><thead><tr><th>Nama terakhir</th><th>WhatsApp</th><th>Pesanan</th><th>Total dibayar</th><th>Terakhir memesan</th><th>Riwayat</th></tr></thead>
  <tbody>${rows.map(o=>`<tr><td><strong>${esc(o.name)}</strong></td><td><a class="link" href="https://wa.me/${o.phone}" target="_blank" rel="noopener">+${o.phone} ↗</a></td>
  <td>${fmt(o.orders)}</td><td>${money(o.paid)}</td><td>${date(o.last_order)}</td><td><a class="link" href="#orders?phone=${o.phone}">Lihat →</a></td></tr>`).join("")}</tbody></table>`;
}

function renderDashboard({summary:s,series,products,latest}) {
  const metrics = [
    ["bag","Total pesanan",fmt(s.orders),"","blue"],
    ["clock","Pesanan baru",fmt(s.fresh),"?status=0","gold"],
    ["box","Dalam proses",fmt(s.active),"?status=active","purple"],
    ["check","Selesai",fmt(s.finished),"?status=8","green"],
    ["wallet","Pembayaran masuk",money(s.revenue),"","teal"]
  ];
  $("metrics").innerHTML=metrics.map(([symbol,title,n,link,tone])=>`<a href="#orders${link}" class="card metric ${tone}">
    <div><span>${title}</span><i>${icon(symbol)}</i></div><strong>${n}</strong></a>`).join("");
  const values = Object.values(series).map(Number);
  const max = Math.ceil(Math.max(4,...values)/4)*4;
  $("chart").innerHTML=`<div class="plot">${[4,3,2,1,0].map(i=>`<div class="gridline"><small>${max*i/4}</small></div>`).join("")}
    <div class="bars">${Object.entries(series).map(([day,qty],i)=>{
      const label=day.slice(-2)+"/"+day.slice(5,7);
      return `<div class="bar" title="${date(day+' 00:00:00')} · ${qty} pesanan">
        <i style="height:${qty*100/max}%">${qty && values.length===7?`<b>${qty}</b>`:""}</i>
        <small>${values.length===7 || i%5===0 ? label:""}</small></div>`;
    }).join("")}</div></div>
    <small class="chart-note">${fmt(values.reduce((a,b)=>a+b,0))} pesanan dalam ${values.length} hari terakhir</small>`;
  const pictures={"Kaos Custom":"kaos_merchora.png","Hoodie Custom":"hoodie_merchora.png","Tumbler Custom":"tumbler_blank.png","Mug Custom":"mug_blank.png","Tote Bag Custom":"tote_bag_blank.png","Pin & Gantungan Kunci":"keychain_blank.png"};
  $("popular").innerHTML=products.length?products.map(p=>`<div class="rank">
    <img alt="" src="assets/${pictures[p.product]||'merchora-logo-concept.png'}">
    <div><strong>${esc(p.product)}</strong><div class="progress"><i style="width:${100*p.qty/products[0].qty}%"></i></div></div><small>${fmt(p.qty)} pcs</small></div>`).join(""):
    empty("Belum ada produk terjual","Peringkat dihitung dari jumlah barang yang dipesan.");
  $("listing").innerHTML=orderTable(latest);
}
async function load() {
  const id=++requestId;
  message($("pageError"));
  if (page==="account") {
    $("reload").disabled=false;
    return;
  }
  $("reload").disabled=true;
  try {
    if(page==="dashboard") {
      const data=await api("dashboard&days="+$("days").value);
      if(id===requestId) renderDashboard(data);
      return;
    }
    $("export").removeAttribute("href");
    const params=new URLSearchParams(new FormData(filters));
    if(phone) params.set("phone",phone);
    params.set("page",current);
    const {rows,stats}=await api(page+"&"+params);
    if(id!==requestId) return;
    if(!rows.length && current>1) { current--;return load(); }
    const customers=page==="customers";
    $("listing").innerHTML=customers?customerTable(rows):orderTable(rows);
    $("filterSummary").hidden=customers;
    $("filterSummary").innerHTML=customers?"":`${phone?`<strong>+${esc(phone)}</strong>`:""}<span>Nilai pesanan <b>${money(stats.total)}</b></span>
      <span>Dibayar <b>${money(stats.paid)}</b></span><span>Sisa <b>${money(stats.total-stats.paid)}</b></span>
      <small>Di luar pesanan batal</small>`;
    $("export").href="api.php?action=export&"+params;
    $("pagination").hidden=false;
    $("pagination").querySelector("span").textContent=`${rows.length?(current-1)*10+1:0}–${(current-1)*10+rows.length} dari ${fmt(stats.records)} ${customers?"pelanggan":"pesanan"}`;
    $("prev").disabled=current<=1;
    $("next").disabled=current*10>=stats.records;
  } catch(e) {
    if(id===requestId) {
      message($("pageError"),e.message);
      $("listing").replaceChildren();
      $("filterSummary").hidden=$("pagination").hidden=true;
    }
  } finally {
    if(id===requestId) $("reload").disabled=false;
  }
}

function dialog(title,html) {
  $("modalTitle").textContent=title;
  $("modalContent").innerHTML=html;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
}
const fileLink=(id,kind)=>`api.php?action=file&id=${id}&kind=${kind}`;
function detail(o) {
  dialog(o.code,`
    <div class="detail-meta">${statusBadge(o.status)}<small>${date(o.created_at,true)} WIB</small></div>
    <div class="detail-grid">
      <div><small>Pelanggan</small><strong>${esc(o.name)}</strong>
        <a href="https://wa.me/${o.phone}" target="_blank" rel="noopener" class="link">+${o.phone} ↗</a></div>
      <div><small>Produk</small><strong>${esc(o.product)} · ${fmt(o.quantity)} pcs</strong>
        ${esc([o.color,o.size].filter(Boolean).join(" · ")||"Tanpa spesifikasi tambahan")}</div>
    </div>
    <div class="amounts">
      <span>Nilai pesanan<b>${money(o.total)}</b></span>
      <span>Dibayar<b>${money(o.paid)}</b></span>
      <span>Sisa<b>${money(o.total-o.paid)}</b></span>
    </div>
    <h3>Catatan pelanggan</h3><p class="note">${esc(o.notes||"—")}</p>
    ${o.internal_notes?`<h3>Catatan internal</h3><p class="note">${esc(o.internal_notes)}</p>`:""}
    ${o.files.design?`<h3>File desain</h3><a class="link" href="${fileLink(o.id,"design")}">Unduh ${esc(o.files.design)} ↓</a>`:""}
    ${o.files.preview?`<h3>Pratinjau Studio Desain</h3><a href="${fileLink(o.id,"preview")}" target="_blank" rel="noopener">
      <img alt="Desain pelanggan" class="preview" src="${fileLink(o.id,"preview")}"></a>`:""}
    <h3>Riwayat status</h3>
    ${o.history.map(h=>`<div class="event"><strong>${esc(session.statuses[h.status])}</strong><small>${esc(h.actor)} · ${date(h.created_at,true)}</small></div>`).join("")}
    <div class="buttons"><button class="danger" id="remove">${icon("trash")} Hapus</button>
      <button class="btn btn-primary" id="edit">${icon("edit")} Edit pesanan</button></div>`);
  $("edit").onclick=()=>editor(o);
  $("remove").onclick=()=>confirmDelete(o);
}

function confirmDelete(o) {
  dialog("Hapus pesanan?",`<form id="confirm">
    <p>Pesanan <b>${esc(o.code)}</b> milik <b>${esc(o.name)}</b>, semua lampiran, dan riwayat statusnya akan dihapus permanen.</p>
    <input type="hidden" name="id" value="${o.id}"><input type="hidden" name="version" value="${o.version}">
    <p role="alert" class="form-error" hidden></p><div class="buttons">
      <button type="button" class="btn btn-outline" id="cancelDelete">Batal</button>
      <button class="btn btn-delete" type="submit">Hapus permanen</button></div></form>`);
  $("cancelDelete").onclick=()=>detail(o);
  $("confirm").onsubmit=e=>{
    e.preventDefault();
    submit(e.target,"delete",()=>saved("Pesanan dihapus"));
  };
}
function saved(text) {
  modal.close();
  toast(text);
  load();
}

function editor(o={}) {
  const edit=!!o.id;
  const input=(label,key,attrs="",fallback="")=>`<label>${label}<input name="${key}" value="${esc(o[key]??fallback)}" ${attrs}></label>`;
  dialog(edit?"Edit "+o.code:"Tambah pesanan",`<form id="editForm">
    ${edit?`<input type="hidden" name="id" value="${o.id}"><input type="hidden" name="version" value="${o.version}">`:""}
    <div class="entry-grid">
      ${input("Nama pelanggan *","name",'required maxlength="100"')}
      ${input("Nomor WhatsApp *","phone",'required type="tel" maxlength="30" placeholder="08xxxxxxxxxx"')}
      <label>Produk *<select name="product" required><option value="">Pilih produk</option>${options(session.products,o.product)}</select></label>
      ${input("Jumlah (pcs) *","quantity",'type="number" min="1" max="1000000" required',1)}
      ${input("Warna","color",'maxlength="120"')}
      ${input("Ukuran / spesifikasi","size",'maxlength="200"')}
      ${input("Nilai pesanan (Rp)","total",'type="number" min="0" max="999999999999" required',0)}
      ${input("Sudah dibayar (Rp)","paid",'type="number" min="0" max="999999999999" required',0)}
      <label class="wide">Status pesanan<select name="status">${options(session.statuses,o.status??0,true)}</select></label>
      <label class="wide">Catatan pelanggan<textarea name="notes" maxlength="3000">${esc(o.notes)}</textarea></label>
      <label class="wide">Catatan internal<textarea name="internal_notes" maxlength="3000" placeholder="Hanya terlihat oleh admin">${esc(o.internal_notes)}</textarea></label>
      <label class="wide">${o.files?.design?"Ganti":"Unggah"} file desain · PNG, JPG, PDF, SVG hingga 5 MB
        <input type="file" name="design" accept=".png,.jpg,.jpeg,.pdf,.svg"></label>
      ${o.files?.design?`<label class="wide remove-file"><input type="checkbox" name="remove_design" value="1">Hapus ${esc(o.files.design)}</label>`:""}
    </div>
    <p role="alert" class="form-error" hidden></p>
    <div class="buttons">
      ${edit?'<button type="button" class="danger" id="remove">Hapus pesanan</button>':""}
      <button type="button" class="btn btn-outline" data-close>Batal</button>
      <button class="btn btn-primary" type="submit">${edit?"Simpan perubahan":"Buat pesanan"}</button>
    </div></form>`);
  if(edit) $("remove").onclick=()=>confirmDelete(o);
  $("editForm").onsubmit=e=>{
    e.preventDefault();
    submit(e.target,edit?"edit":"add",data=>saved(edit?"Pesanan diperbarui":"Pesanan dibuat · "+data.code));
  };
}

$("newOrder").onclick=()=>editor();
modal.addEventListener("click",e=>{if(e.target.closest("[data-close]")) modal.close();});
$("listing").onclick=async e=>{
  const button=e.target.closest("[data-detail],[data-edit]");
  if(!button) return;
  button.disabled=true;
  try {
    const order=await api("detail&id="+(button.dataset.detail||button.dataset.edit));
    if(button.dataset.edit)editor(order);
    else detail(order);
  } catch(error) {toast(error.message);}
  finally {button.disabled=false;}
};
if (location.protocol==="file:") location.replace("http://localhost/merchora/admin.html");
else boot();
