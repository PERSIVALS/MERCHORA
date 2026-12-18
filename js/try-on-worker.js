// Classic workers support importScripts used by the local MediaPipe WASM loader.
const kind = new URL(self.location.href).searchParams.get('model');
try {
  importScripts('./try-on-tracking.js');
  self.MerchoraTryOnTracking.createTracking(kind)
    .then(analyze => {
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
    })
    .catch(error => self.postMessage({ error: String(error) }));
} catch (error) {
  self.postMessage({ error: String(error) });
}
