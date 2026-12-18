(() => {
  const isFile = location.protocol === 'file:';
  const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.min.js';

  let threePromise;
  function loadThree() {
    if (!threePromise) {
      const url = isFile
        ? THREE_CDN
        : new URL('assets/try-on/runtime/three/build/three.module.min.js', location.href).href;
      threePromise = import(url);
    }
    return threePromise;
  }

  async function loadGarments() {
    if (isFile && Array.isArray(window.MERCHORA_TRYON_FILE_DATA)) {
      return window.MERCHORA_TRYON_FILE_DATA;
    }
    const response = await fetch(new URL('assets/try-on/garments.json', location.href));
    if (!response.ok) throw new Error('Katalog tidak tersedia.');
    return response.json();
  }

  window.MerchoraTryOnRuntime = { isFile, loadThree, loadGarments };
})();
