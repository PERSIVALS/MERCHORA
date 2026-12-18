(() => {

  function getAssetsBase() {
    return typeof importScripts === 'function'
      ? new URL('../assets/try-on/', self.location.href)
      : new URL('assets/try-on/', self.location.href);
  }

  let visionPromise;
  function loadVision(local) {
    if (!visionPromise) {
      const bundleUrl = local?.bundleURL ?? new URL('runtime/vision_bundle.mjs', getAssetsBase()).href;
      visionPromise = import(bundleUrl);
    }
    return visionPromise;
  }

  // Each worker owns just one model. A slow segmentation never queues behind a pose.
  async function createTracking(kind, local) {
    const { FilesetResolver, ImageSegmenter, PoseLandmarker } = await loadVision(local);
    const files = local ?? await FilesetResolver.forVisionTasks(new URL('runtime/wasm', getAssetsBase()).href);
    const pose = kind === 'pose';
    const modelFile = pose ? 'models/pose_landmarker_lite.task' : 'models/selfie_multiclass.tflite';
    const modelPath = local?.modelPath ?? new URL(modelFile, getAssetsBase()).href;
    const options = {
      baseOptions: { modelAssetPath: modelPath },
      runningMode: 'VIDEO',
    };
    if (pose) {
      const detector = await PoseLandmarker.createFromOptions(files, { ...options, numPoses: 1 });
      return (frame, time) => detector.detectForVideo(frame, time).landmarks[0] ?? null;
    }
    const segmenter = await ImageSegmenter.createFromOptions(files, {
      ...options, outputCategoryMask: true, outputConfidenceMasks: false,
    });
    return (frame, time) => {
      let mask = null;
      segmenter.segmentForVideo(frame, time, ({ categoryMask }) => {
        if (categoryMask) mask = {
          width: categoryMask.width, height: categoryMask.height,
          labels: categoryMask.getAsUint8Array().slice(),
        };
      });
      return mask;
    };
  }

  async function createOfflineTracking(kind, files) {
    // Blob URLs on a file page are scoped to their creator. Create them in
    // the worker after transferring the underlying Blobs from the page.
    const local = {
      bundleURL: URL.createObjectURL(files.bundle),
      wasmLoaderPath: URL.createObjectURL(files.wasmLoader),
      wasmBinaryPath: URL.createObjectURL(files.wasmBinary),
      modelPath: URL.createObjectURL(files.model),
    };
    try {
      return await createTracking(kind, local);
    } finally {
      for (const url of Object.values(local)) URL.revokeObjectURL(url);
    }
  }

  async function loadModel(kind) {
    const runtime = self.MerchoraTryOnRuntime;
    const offline = runtime.isFile ? await runtime.localVisionFiles(kind) : null;
    if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function') {
      let url;
      if (offline) {
        url = runtime.scriptURL(offline.worker);
      } else {
        url = new URL('js/try-on-worker.js', self.location.href);
        url.searchParams.set('model', kind);
      }
      let worker;
      try {
        worker = new Worker(url);
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Tracking worker timeout')), 18000);
          worker.onmessage = ({ data }) => {
            clearTimeout(timer);
            if (data.error) reject(new Error(data.error));
            else resolve();
          };
          worker.onerror = event => { clearTimeout(timer); reject(event); };
          if (offline) worker.postMessage({ kind, files: offline.files });
        });
        return async (frame, timestamp) => {
          const bitmap = await createImageBitmap(frame);
          return new Promise((resolve, reject) => {
            worker.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.result);
            worker.onerror = reject;
            worker.postMessage({ bitmap, timestamp, kind }, [bitmap]);
          });
        };
      } catch (error) {
        worker?.terminate();
        console.info('Tracking worker unavailable', error);
      } finally {
        if (offline) URL.revokeObjectURL(url);
      }
    }
    // Keep the camera responsive on browsers without worker-based vision support.
    if (kind === 'mask') return null;
    return offline ? createOfflineTracking(kind, offline.files) : createTracking(kind);
  }

  async function startTracking() {
    const models = { pose: await loadModel('pose'), mask: null };
    loadModel('mask').then(fn => { models.mask = fn; })
      .catch(error => console.warn('Segmentation unavailable', error));
    return models;
  }

  self.MerchoraTryOnTracking = { createTracking, createOfflineTracking, startTracking };
})();
