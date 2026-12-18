(async () => {
  const runtime = window.MerchoraTryOnRuntime;
  const video = document.querySelector('video');
  const canvas = document.querySelector('canvas');
  const viewer = document.querySelector('.viewer');
  const look = document.querySelector('#look');
  const catalog = document.querySelector('#catalog');
  const power = document.querySelector('#power');
  const status = document.querySelector('#status');
  const help = document.querySelector('#local-help');
  const assets = new URL('assets/try-on/', location.href);

  const WIDTH = 1280, HEIGHT = 720;
  // The video stays on the browser compositor at its original resolution.
  // Only the inference workers need a downsampled copy of the latest frame.
  const sample = document.createElement('canvas');
  sample.width = 448;
  sample.height = 252;
  const sampleContext = sample.getContext('2d', { alpha: false, desynchronized: true });
  const busy = { pose: false, mask: false };
  let current, session, tracking, selection = 0;

  let THREE;
  try {
    THREE = await runtime.loadThree();
  } catch (error) {
    console.error(error);
    if (runtime.isFile && help) help.hidden = false;
    status.textContent = runtime.isFile
      ? 'Gagal memuat mesin 3D. Periksa koneksi internet atau gunakan server lokal.'
      : 'Live Try-On gagal dimuat. Periksa koneksi dan muat ulang halaman.';
    return;
  }

  const occlusion = window.MerchoraTryOn.createOcclusion(THREE);
  const { clearGarment, drawGarment, initRenderer, prepareGarment, smoothPose } =
    window.MerchoraTryOn.createFit(THREE, occlusion);
  const { angleCoverage, measureClothing, shoulderFrame } = window.MerchoraTryOn.measure;

  const errors = {
    NotAllowedError: 'Akses kamera ditolak. Izinkan kamera melalui pengaturan situs.',
    NotFoundError: 'Kamera tidak ditemukan.',
    OverconstrainedError: 'Pilih kamera yang mendukung 1280 × 720.',
    NotReadableError: 'Kamera sedang dipakai atau tidak dapat dibuka.',
  };
  function message(value) {
    if (status.textContent !== value) status.textContent = value;
  }
  function cameraError(text) {
    return Object.assign(new Error(text), { userMessage: text });
  }
  function garmentSrc(item) {
    return item.dataUrl || new URL(item.file, assets).href;
  }
  function stop(reason = 'Kamera mati.') {
    const stopped = session;
    session = null;
    if (stopped?.callback != null) {
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(stopped.callback);
      else cancelAnimationFrame(stopped.callback);
    }
    if (stopped?.animation != null) cancelAnimationFrame(stopped.animation);
    stopped?.stream?.getTracks().forEach(track => {
      track.onended = null;
      track.stop();
    });
    video.pause();
    video.srcObject = null;
    canvas.hidden = video.hidden = true;
    look.hidden = false;
    clearGarment();
    sampleContext.clearRect(0, 0, sample.width, sample.height);
    power.textContent = 'Aktifkan kamera';
    power.setAttribute('aria-pressed', 'false');
    message(reason);
  }

  function queueFrame(active) {
    if (session !== active) return;
    active.callback = video.requestVideoFrameCallback
      ? video.requestVideoFrameCallback(now => capture(active, now))
      : requestAnimationFrame(now => capture(active, now));
  }

  function capture(active, now) {
    if (session !== active) return;
    queueFrame(active);
    if (video.readyState < 2 || video.currentTime === active.videoTime) return;
    const poseDue = !busy.pose && now - active.poseTime >= 24;
    const maskDue = !busy.mask && active.tracking.mask && active.pose &&
      now - active.maskTime >= active.maskInterval;
    if (!poseDue && !maskDue) return;
    active.videoTime = video.currentTime;
    sampleContext.drawImage(video, 0, 0, sample.width, sample.height);
    if (poseDue) infer(active, 'pose', now);
    if (maskDue) infer(active, 'mask', now);
  }

  async function infer(active, kind, time) {
    busy[kind] = true;
    active[kind + 'Time'] = time;
    if (kind === 'mask') {
      active.maskReference = active.pose;
      active.referenceTime = active.lastSeen;
    }
    try {
      const result = await active.tracking[kind](sample, time);
      if (session !== active) return;
      if (kind === 'pose') {
        const age = time - active.lastSeen;
        const previous = age < 320 ? active.pose : null;
        const next = smoothPose(result, previous, age);
        if (!next) return;
        active.previous = previous;
        active.pose = next;
        active.step = Math.max(16, age);
        active.lastSeen = time;
        active.received = performance.now();
        if (busy.mask && Math.abs(time-active.maskTime) < Math.abs(active.referenceTime-active.maskTime)) {
          active.maskReference = next;
          active.referenceTime = time;
        }
      } else {
        active.maskInterval = Math.min(250, Math.max(100, (performance.now()-time)*1.12));
        if (!result || !active.pose || !active.maskReference || performance.now()-time > 500) return;
        // Use the closest pose at capture, never the latest pose at mask delivery.
        const pose = active.maskReference;
        const body = shoulderFrame(pose);
        if (body) {
          active.fit = measureClothing(result, pose, body, active.fit);
          active.mask = { ...result, time, pose };
        }
      }
    } catch (error) {
      if (session !== active) return;
      if (kind === 'mask') {
        console.warn('Segmentation paused', error);
        active.tracking.mask = null;
      } else {
        console.error(error);
        tracking = null;
        stop('Pelacakan terhenti. Aktifkan kembali kamera.');
      }
    } finally {
      busy[kind] = false;
    }
  }

  // Ease between measurements, with a short, bounded lead for moving joints.
  // Never continue extrapolating a lost subject or predict across reacquisition.
  function displayPose(active, now) {
    const { pose, previous, step, received } = active;
    if (!previous || step > 180) return pose;
    const elapsed = Math.max(0, now - received);
    const lead = Math.min(40, elapsed + 10) / step;
    const settle = Math.exp(-elapsed / Math.min(22, step * .35));
    const amount = Math.min(.75, lead) - .56 * settle;
    const span = Math.hypot(pose[11].x-pose[12].x, pose[11].y-pose[12].y);
    return pose.map((p,i) => {
      const dx = p.x-previous[i].x, dy = p.y-previous[i].y;
      const d = Math.hypot(dx, dy);
      const limit = span * (i >= 13 && i <= 22 ? .13 : .055);
      const gain = amount < 0 ? amount : Math.min(amount, limit / Math.max(1,d)) * Math.min(1,d/9);
      return { ...p, x:p.x+dx*gain, y:p.y+dy*gain };
    });
  }

  function animate(active, now) {
    if (session !== active) return;
    active.animation = requestAnimationFrame(t => animate(active,t));
    if (now - active.drawTime < 14) return;
    const dt = Math.min(80, now - active.drawTime);
    active.drawTime = now;
    const age = now - active.lastSeen;
    if (age > 510 && active.pose) {
      active.pose = active.previous = active.mask = active.fit = active.maskReference = null;
    }
    const pose = active.pose && displayPose(active, now);
    const body = pose && shoulderFrame(pose);
    const target = body && age < 245 ? angleCoverage(pose,body) : 0;
    active.opacity += (target - active.opacity) * (1 - Math.exp(-dt/66));
    if (body && current && active.opacity > .025) {
      drawGarment(current.parts, pose, active.fit, body, active.opacity, active.mask, now);
      active.visible = true;
    } else if (active.visible) {
      clearGarment();
      active.visible = false;
    }
    message(body && active.opacity > .45 ? '1280 × 720 · Tubuh terdeteksi'
      : pose && age < 245 ? 'Hadapkan dada ke kamera.'
      : 'Mundur hingga kedua bahu terlihat.');
  }

  async function start() {
    const active = {
      poseTime: -Infinity, maskTime: -Infinity, maskInterval: 125,
      lastSeen: -Infinity, drawTime: 0, opacity: 0,
    };
    session = active;
    power.textContent = 'Matikan kamera';
    power.setAttribute('aria-pressed', 'true');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw cameraError('Akses kamera memerlukan HTTPS atau localhost.');
      }
      try {
        initRenderer(canvas);
      } catch {
        throw cameraError('Live Try-On memerlukan browser dengan WebGL 2 aktif.');
      }
      message('Menunggu izin kamera…');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { exact: WIDTH }, height: { exact: HEIGHT },
          facingMode: { ideal: 'user' }, frameRate: { ideal: 30 },
        },
      });
      if (session !== active) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      active.stream = stream;
      stream.getVideoTracks()[0].onended = () => stop('Kamera terputus.');
      video.srcObject = stream;
      await video.play();
      if (session !== active) return;
      if (video.videoWidth !== WIDTH || video.videoHeight !== HEIGHT) {
        throw cameraError('Kamera ini tidak memberikan resolusi 1280 × 720.');
      }
      video.hidden = canvas.hidden = false;
      look.hidden = true;
      message('Memuat pelacakan tubuh…');
      tracking ??= window.MerchoraTryOnTracking.startTracking()
        .catch(error => { tracking = null; throw error; });
      active.tracking = await tracking;
      if (session !== active) return;
      queueFrame(active);
      animate(active, performance.now());
    } catch (error) {
      if (session !== active) return;
      if (runtime.isFile && help && !errors[error.name] && !error.userMessage) {
        help.hidden = false;
      }
      stop(errors[error.name] ?? error.userMessage ?? 'Pelacakan gagal dimuat. Periksa koneksi internet atau aktifkan kembali kamera.');
      console.error(error);
    }
  }
  power.addEventListener('click', () => { if (session) stop(); else start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && session) stop(); });
  window.addEventListener('pagehide', () => { if (session) stop(); });

  async function select(item, button) {
    const version = ++selection;
    const image = new Image();
    image.src = garmentSrc(item);
    try {
      await image.decode();
      if (version !== selection) return;
      const parts = prepareGarment(image, item);
      current?.parts.dispose();
      current = { parts };
      look.src = image.src;
      look.alt = item.name;
      for (const option of catalog.children) option.setAttribute('aria-pressed', String(option === button));
      power.disabled = false;
      if (!session) message('Siap menggunakan kamera 1280 × 720.');
    } catch (error) {
      console.error(error);
      if (version === selection) message('Gambar pakaian gagal dimuat. Pilih pakaian lainnya.');
    }
  }

  const dragType = 'application/x-merchora-garment';
  viewer.addEventListener('dragover', event => {
    if (event.dataTransfer.types.includes(dragType)) event.preventDefault();
  });
  viewer.addEventListener('drop', event => {
    const file = event.dataTransfer.getData(dragType);
    const option = Array.from(catalog.children).find(button => button.dataset.file === file);
    if (option) {
      event.preventDefault();
      option.click();
    }
  });

  try {
    const items = await runtime.loadGarments();
    for (const item of items) {
      const button = document.createElement('button');
      const thumb = new Image();
      button.type = 'button';
      button.className = 'item';
      button.setAttribute('aria-pressed', 'false');
      button.dataset.file = item.file;
      button.draggable = true;
      thumb.alt = '';
      thumb.draggable = false;
      thumb.src = garmentSrc(item);
      button.append(thumb, document.createTextNode(item.name));
      catalog.append(button);
      button.addEventListener('dragstart', event => {
        event.dataTransfer.setData(dragType, item.file);
        event.dataTransfer.effectAllowed = 'copy';
      });
      button.addEventListener('click', () => select(item, button));
    }
    await select(items[0], catalog.firstElementChild);
  } catch (error) {
    console.error(error);
    message('Koleksi gagal dimuat. Muat ulang halaman.');
  }
})();
