(() => {
  const isFile = self.location.protocol === 'file:';
  const VISION_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18';
  const POSE_MODEL_CDN = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

  function getAssetsBase() {
    return typeof importScripts === 'function'
      ? new URL('../assets/try-on/', self.location.href)
      : new URL('assets/try-on/', self.location.href);
  }

  let visionPromise;
  function loadVision() {
    if (!visionPromise) {
      const bundleUrl = isFile
        ? `${VISION_CDN}/vision_bundle.mjs`
        : new URL('runtime/vision_bundle.mjs', getAssetsBase()).href;
      visionPromise = import(bundleUrl);
    }
    return visionPromise;
  }

  // Each worker owns just one model. A slow segmentation never queues behind a pose.
  async function createTracking(kind) {
    const { FilesetResolver, ImageSegmenter, PoseLandmarker } = await loadVision();
    const assets = getAssetsBase();
    const wasmBase = isFile ? `${VISION_CDN}/wasm` : new URL('runtime/wasm', assets).href;
    const files = await FilesetResolver.forVisionTasks(wasmBase);
    const pose = kind === 'pose';
    const modelPath = pose
      ? (isFile ? POSE_MODEL_CDN : new URL('models/pose_landmarker_lite.task', assets).href)
      : new URL('models/selfie_multiclass.tflite', assets).href;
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

  async function loadModel(kind) {
    if (!isFile && typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function') {
      const url = new URL('js/try-on-worker.js', self.location.href);
      url.searchParams.set('model', kind);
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
      }
    }
    // Keep the camera responsive on browsers without worker-based vision support.
    if (kind === 'mask') return null;
    return createTracking(kind);
  }

  async function startTracking() {
    const models = { pose: await loadModel('pose'), mask: null };
    if (!isFile) {
      loadModel('mask').then(fn => { models.mask = fn; })
        .catch(error => console.warn('Segmentation unavailable', error));
    }
    return models;
  }

  self.MerchoraTryOnTracking = { createTracking, startTracking };
})();
