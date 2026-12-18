// Classic workers support importScripts used by the MediaPipe WASM loader.
async function initialize(kind, files) {
  try {
    const tracking = self.MerchoraTryOnTracking;
    const analyze = await (files ? tracking.createOfflineTracking(kind, files) : tracking.createTracking(kind));
    self.onmessage = ({ data: { bitmap, timestamp } }) => {
      try {
        const result = analyze(bitmap, timestamp);
        self.postMessage({ result }, result?.labels ? [result.labels.buffer] : []);
      } catch (error) {
        self.postMessage({ error: String(error) });
      } finally {
        bitmap.close();
      }
    };
    self.postMessage({ ready: true });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
}

if (self.location.protocol === 'blob:') {
  self.onmessage = ({ data: { kind, files } }) => initialize(kind, files);
} else {
  try {
    importScripts('./try-on-tracking.js');
    initialize(new URL(self.location.href).searchParams.get('model'));
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
}
