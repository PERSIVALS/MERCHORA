const $ = (id) => document.getElementById(id);
    const statuses = ["Pesanan diterima","Menunggu konfirmasi harga","Menunggu persetujuan desain","Menunggu DP","Dalam produksi","Quality control","Menunggu pelunasan","Dalam pengiriman","Selesai"];
    let orders = [];
    let pendingDesignPreview = "";
    try { orders = JSON.parse(localStorage.getItem("merchora_demo_orders") || "[]"); } catch(e) { orders = []; }

    function openOrder(product=""){
      $("orderOverlay").classList.add("show");
      $("orderFormWrap").style.display="block";
      $("orderSuccess").style.display="none";
      if(product) $("productSelect").value=product;
      document.body.style.overflow="hidden";
    }
    function openTracking(code=""){
      $("trackingOverlay").classList.add("show");
      $("trackingCode").value=code;
      $("trackResult").style.display="none";
      document.body.style.overflow="hidden";
    }
    function openAdmin(){
      renderAdmin();
      $("adminOverlay").classList.add("show");
      document.body.style.overflow="hidden";
    }
    function closeModal(id){
      $(id).classList.remove("show");
      if(!document.querySelector(".overlay.show")) document.body.style.overflow="";
    }
    function showToast(message){
      $("toast").textContent=message;
      $("toast").classList.add("show");
      setTimeout(()=>$("toast").classList.remove("show"),2400);
    }
    function persistOrders(){ localStorage.setItem("merchora_demo_orders",JSON.stringify(orders)); }
    function createCode(){ return "MER-"+String(Date.now()).slice(-6); }

    $("orderForm").addEventListener("submit",function(e){
      e.preventDefault();
      const fd=new FormData(this);
      const order={
        code:createCode(), name:fd.get("name"), phone:fd.get("phone"),
        product:fd.get("product"), quantity:fd.get("quantity"),
        color:fd.get("color"), size:fd.get("size"), notes:fd.get("notes"),
        status:0, created:new Date().toLocaleDateString("id-ID"), designPreview:pendingDesignPreview
      };
      const file=$("designFile").files[0];
      order.fileName=file?file.name:"";
      orders.unshift(order); persistOrders(); pendingDesignPreview="";
      $("generatedCode").textContent=order.code;
      $("orderFormWrap").style.display="none";
      $("orderSuccess").style.display="block";
      this.reset(); $("quantity").value=20; $("fileName").textContent="Format: PNG, JPG, PDF, atau SVG. File hanya dicatat pada prototype ini.";
    });

    $("designFile").addEventListener("change",function(){
      $("fileName").textContent=this.files[0] ? "File dipilih: "+this.files[0].name : "Format: PNG, JPG, PDF, atau SVG.";
    });

    $("trackingForm").addEventListener("submit",function(e){
      e.preventDefault();
      const code=$("trackingCode").value.trim().toUpperCase();
      const order=orders.find(o=>o.code.toUpperCase()===code);
      $("trackResult").style.display="block";
      if(order){
        $("trackOrderTitle").textContent="Order "+order.code;
        $("trackOrderDesc").textContent=order.product+" · "+order.quantity+" pcs · "+order.name;
        const current=Math.max(0,Math.min(statuses.length-1,Number(order.status)||0));
        $("trackSteps").innerHTML=statuses.map((s,i)=>`<div class="track-line"><span class="dot ${i<=current?"":"pending"}"></span><span style="color:${i<=current?"#174c35":"#92958b"};font-weight:${i===current?900:600}">${s}${i===current?" · Status saat ini":""}</span></div>`).join("");
      } else {
        $("trackOrderTitle").textContent="Nomor pesanan tidak ditemukan";
        $("trackOrderDesc").textContent="Coba gunakan nomor pesanan yang dibuat dari formulir prototype ini.";
        $("trackSteps").innerHTML="";
      }
    });

    function renderAdmin(){
      $("adminRows").innerHTML=orders.map((o,i)=>`<tr><td><b>${o.code}</b><br><span style="color:#92958b">${o.created}</span></td><td>${escapeHtml(o.name)}</td><td>${escapeHtml(o.product)}</td><td>${escapeHtml(String(o.quantity))}</td><td>${o.designPreview?`<button class="text-btn" onclick="viewDesign('${o.code}')">Lihat</button>`:"—"}</td><td><select class="status-select"  onchange="updateStatus('${o.code}',this.value)">${statuses.map((s,j)=>`<option value="${j}" ${Number(o.status)===j?"selected":""}>${s}</option>`).join("")}</select></td></tr>`).join("");
      $("adminEmpty").style.display=orders.length?"none":"block";
    }
    function updateStatus(code,value){
      const order=orders.find(o=>o.code===code);
      if(order){order.status=Number(value);persistOrders();showToast("Status pesanan diperbarui");}
    }
    function escapeHtml(value){
      return String(value).replace(/[&<>"']/g, ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    }


    // Studio Desain: local canvas mockup editor
    let designImage = null;
    const designCanvas = $("designCanvas");
    const designCtx = designCanvas.getContext("2d");
    const productOrderNames = {
      "Kaos Custom":"Kaos Custom",
      "Hoodie Custom":"Hoodie Custom",
      "Tote Bag Custom":"Tote Bag Custom",
      "Mug Custom":"Mug Custom",
      "Tumbler Custom":"Tumbler Custom"
    };

    function roundedRect(ctx,x,y,w,h,r){
      const radius=Math.min(r,w/2,h/2);
      ctx.beginPath();
      ctx.moveTo(x+radius,y);
      ctx.arcTo(x+w,y,x+w,y+h,radius);
      ctx.arcTo(x+w,y+h,x,y+h,radius);
      ctx.arcTo(x,y+h,x,y,radius);
      ctx.arcTo(x,y,x+w,y,radius);
      ctx.closePath();
    }

    function drawMerchBase(product,color){
      const ctx=designCtx;
      ctx.save();
      ctx.lineJoin="round"; ctx.lineCap="round"; ctx.lineWidth=12;
      ctx.strokeStyle="#263c30";
      const gradient=ctx.createLinearGradient(250,170,650,620);
      gradient.addColorStop(0,"#ffffff22");
      gradient.addColorStop(.48,color);
      gradient.addColorStop(1,"#00000020");
      ctx.fillStyle=gradient;

      if(product==="Kaos Custom" || product==="Hoodie Custom"){
        ctx.beginPath();
        ctx.moveTo(350,165); ctx.lineTo(270,205); ctx.lineTo(160,330);
        ctx.lineTo(260,390); ctx.lineTo(315,325); ctx.lineTo(315,610);
        ctx.lineTo(585,610); ctx.lineTo(585,325); ctx.lineTo(640,390);
        ctx.lineTo(740,330); ctx.lineTo(630,205); ctx.lineTo(550,165);
        ctx.lineTo(505,205); ctx.lineTo(395,205); ctx.closePath();
        ctx.fill(); ctx.stroke();
        if(product==="Hoodie Custom"){
          ctx.beginPath(); ctx.moveTo(365,174); ctx.quadraticCurveTo(450,70,535,174);
          ctx.lineTo(510,250); ctx.quadraticCurveTo(450,290,390,250); ctx.closePath();
          ctx.fillStyle=color; ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(420,235); ctx.lineTo(405,305);
          ctx.moveTo(480,235); ctx.lineTo(495,305);
          ctx.strokeStyle="#f5ebd4"; ctx.lineWidth=7; ctx.stroke();
          ctx.fillStyle="#ffffff18"; roundedRect(ctx,365,445,170,95,20); ctx.fill();
          ctx.strokeStyle="#263c30"; ctx.lineWidth=8; ctx.stroke();
        } else {
          ctx.beginPath(); ctx.ellipse(450,195,62,33,0,0,Math.PI*2);
          ctx.fillStyle="#f4ead6"; ctx.fill(); ctx.stroke();
        }
      } else if(product==="Tote Bag Custom"){
        ctx.beginPath(); ctx.moveTo(310,260); ctx.lineTo(590,260);
        ctx.lineTo(625,625); ctx.lineTo(275,625); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(365,275); ctx.lineTo(365,195);
        ctx.quadraticCurveTo(365,110,450,110); ctx.quadraticCurveTo(535,110,535,195);
        ctx.lineTo(535,275); ctx.strokeStyle="#263c30"; ctx.lineWidth=24; ctx.stroke();
        ctx.strokeStyle="#ffffff55"; ctx.lineWidth=8; ctx.stroke();
      } else if(product==="Mug Custom"){
        ctx.beginPath(); ctx.ellipse(610,405,90,120,0,0,Math.PI*2);
        ctx.strokeStyle="#263c30"; ctx.lineWidth=28; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(610,405,90,120,0,0,Math.PI*2);
        ctx.strokeStyle="#f4ead6"; ctx.lineWidth=12; ctx.stroke();
        roundedRect(ctx,260,250,350,310,36); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(435,252,175,24,0,0,Math.PI*2);
        ctx.fillStyle="#ffffff88"; ctx.fill(); ctx.stroke();
      } else {
        roundedRect(ctx,355,165,190,70,18); ctx.fillStyle="#202b25"; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(350,225); ctx.lineTo(550,225);
        ctx.lineTo(520,625); ctx.lineTo(380,625); ctx.closePath();
        ctx.fillStyle=gradient; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(365,245); ctx.lineTo(535,245);
        ctx.strokeStyle="#ffffff66"; ctx.lineWidth=7; ctx.stroke();
      }
      ctx.restore();
    }

    function drawDesignPreview(){
      const ctx=designCtx;
      const product=$("designProduct").value;
      const baseColor=$("designColor").value;
      const textColor=$("designTextColor").value;
      const scale=Number($("designScale").value)/100;
      const position=Number($("designY").value);
      const text=$("designText").value.trim();
      const font=$("designFont").value;

      ctx.clearRect(0,0,900,760);
      ctx.fillStyle="#f4ead6"; ctx.fillRect(0,0,900,760);
      ctx.fillStyle="#ffffff66"; ctx.beginPath(); ctx.arc(450,350,285,0,Math.PI*2); ctx.fill();
      ctx.fillStyle="#174c3510"; ctx.beginPath(); ctx.arc(450,350,235,0,Math.PI*2); ctx.fill();
      ctx.fillStyle="rgba(35,49,39,.13)"; ctx.beginPath(); ctx.ellipse(450,660,230,24,0,0,Math.PI*2); ctx.fill();
      drawMerchBase(product,baseColor);

      let centerY=product==="Tote Bag Custom"?435:product==="Mug Custom"?405:product==="Tumbler Custom"?395:390;
      centerY += (position-50)*3.2;
      const maxW=(product==="Tumbler Custom"?105:product==="Mug Custom"?165:190)*scale;
      const maxH=(product==="Tumbler Custom"?125:product==="Mug Custom"?125:145)*scale;

      ctx.save();
      ctx.strokeStyle="#ffffff99"; ctx.lineWidth=3; ctx.setLineDash([9,9]);
      roundedRect(ctx,450-maxW*.72,centerY-maxH*.62,maxW*1.44,maxH*1.5,12);
      ctx.stroke(); ctx.restore();

      if(designImage){
        const ratio=Math.min(maxW/designImage.width,maxH/designImage.height);
        const w=designImage.width*ratio, h=designImage.height*ratio;
        ctx.drawImage(designImage,450-w/2,centerY-h/2,w,h);
      } else if(!text){
        ctx.save(); ctx.fillStyle="#ffffff"; ctx.font="900 34px Arial";
        ctx.textAlign="center"; ctx.shadowColor="#00000025"; ctx.shadowBlur=3;
        ctx.fillText("YOUR DESIGN",450,centerY+10,maxW*1.4); ctx.restore();
      }

      if(text){
        ctx.save();
        const fontSize=Math.max(22,Math.min(54,48*scale));
        ctx.font=`900 ${fontSize}px ${font}`;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.lineWidth=5; ctx.strokeStyle="#00000022"; ctx.fillStyle=textColor;
        ctx.shadowColor="#00000035"; ctx.shadowBlur=4; ctx.shadowOffsetY=2;
        ctx.strokeText(text,450,centerY+maxH*.58,product==="Tumbler Custom"?150:300);
        ctx.fillText(text,450,centerY+maxH*.58,product==="Tumbler Custom"?150:300);
        ctx.restore();
      }
      $("designProductLabel").textContent=product;
      $("designScaleValue").textContent=$("designScale").value+"%";
      $("designYValue").textContent=position<43?"Atas":position>57?"Bawah":"Tengah";
    }

    ["designProduct","designColor","designTextColor","designText","designFont","designScale","designY"].forEach(id=>{
      $(id).addEventListener("input",drawDesignPreview);
      $(id).addEventListener("change",drawDesignPreview);
    });

    $("designArtwork").addEventListener("change",function(){
      const file=this.files[0];
      if(!file){designImage=null;$("designFileHint").textContent="PNG, JPG, atau WEBP · Maksimal 5 MB";drawDesignPreview();return;}
      if(file.size>5*1024*1024){
        showToast("Ukuran gambar maksimal 5 MB"); this.value=""; designImage=null; drawDesignPreview(); return;
      }
      const reader=new FileReader();
      reader.onload=(event)=>{
        const img=new Image();
        img.onload=()=>{designImage=img;$("designFileHint").textContent="Artwork siap digunakan: "+file.name;drawDesignPreview();};
        img.onerror=()=>showToast("File gambar tidak dapat dibaca");
        img.src=event.target.result;
      };
      reader.readAsDataURL(file);
    });

    $("resetDesign").addEventListener("click",()=>{
      $("designProduct").value="Kaos Custom"; $("designColor").value="#174c35";
      $("designTextColor").value="#ffffff"; $("designText").value="";
      $("designFont").value="Arial, sans-serif"; $("designScale").value=100; $("designY").value=50;
      $("designArtwork").value=""; designImage=null;
      $("designFileHint").textContent="PNG, JPG, atau WEBP · Maksimal 5 MB";
      drawDesignPreview(); showToast("Desain direset");
    });

    $("downloadDesign").addEventListener("click",()=>{
      drawDesignPreview();
      const link=document.createElement("a");
      link.download="MERCHORA-"+$("designProduct").value.toLowerCase().replace(/[^a-z0-9]+/g,"-")+".png";
      link.href=designCanvas.toDataURL("image/png"); link.click();
      showToast("Preview desain berhasil diunduh");
    });

    $("useDesign").addEventListener("click",()=>{
      drawDesignPreview();
      pendingDesignPreview=designCanvas.toDataURL("image/jpeg",0.78);
      openOrder($("designProduct").value);
      showToast("Preview desain siap dilampirkan ke pesanan");
    });

    function viewDesign(code){
      const order=orders.find(o=>o.code===code);
      if(!order || !order.designPreview){showToast("Preview desain tidak tersedia");return;}
      const previewWindow=window.open("","_blank");
      if(!previewWindow){showToast("Izinkan pop-up untuk melihat preview");return;}
      previewWindow.document.write(`<html><head><title>Preview ${escapeHtml(order.code)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:24px;background:#f4ead6;font-family:Arial;text-align:center;color:#174c35}img{display:block;max-width:min(900px,100%);height:auto;margin:20px auto;border-radius:14px;box-shadow:0 12px 35px #0002}</style></head><body><h2>MERCHORA · ${escapeHtml(order.code)}</h2><img src="${order.designPreview}" alt="Preview desain merchandise"></body></html>`);
      previewWindow.document.close();
    }

    drawDesignPreview();


    document.querySelectorAll(".chip").forEach(btn=>{
      btn.addEventListener("click",()=>{
        document.querySelectorAll(".chip").forEach(b=>b.classList.remove("active"));
        btn.classList.add("active");
        const filter=btn.dataset.filter;
        document.querySelectorAll(".product-card").forEach(card=>{
          card.style.display=(filter==="all"||card.dataset.category===filter)?"":"none";
        });
      });
    });
    $("menuBtn").addEventListener("click",()=>$("navlinks").classList.toggle("open"));
    document.querySelectorAll(".navlinks a").forEach(a=>a.addEventListener("click",()=>$("navlinks").classList.remove("open")));
    document.querySelectorAll(".overlay").forEach(overlay=>{
      overlay.addEventListener("click",e=>{if(e.target===overlay)closeModal(overlay.id);});
    });
    document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".overlay.show").forEach(o=>closeModal(o.id));});
