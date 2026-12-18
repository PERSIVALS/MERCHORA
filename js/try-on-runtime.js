(() => {
  const isFile = location.protocol === 'file:';

  const offline = new URL('assets/try-on/offline/', location.href);
  const packages = new Map();

  function loadOfflinePackage(name) {
    if (!packages.has(name)) {
      const pending = window.MerchoraTryOnLoadScript(new URL(name + '.js', offline).href)
        .then(() => {
          const data = window.MerchoraTryOnPackages[name];
          delete window.MerchoraTryOnPackages[name];
          if (name === 'pose' || name === 'mask') return binaryBlob(data, 'application/octet-stream');
          if (name === 'vision') {
            return {
              bundle: scriptBlob(data.bundle),
              wasmLoader: scriptBlob(data.wasmLoader),
              wasmBinary: binaryBlob(data.wasmBinary, 'application/wasm'),
              worker: data.worker,
            };
          }
          return data;
        })
        .catch(error => {
          packages.delete(name);
          throw error;
        });
      packages.set(name, pending);
    }
    return packages.get(name);
  }

  function scriptBlob(source) {
    return new Blob([source], { type: 'text/javascript' });
  }

  function scriptURL(source) {
    return URL.createObjectURL(scriptBlob(source));
  }

  function binaryBlob(encoded, type) {
    const bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(encoded)
      : Uint8Array.from(atob(encoded), value => value.charCodeAt(0));
    return new Blob([bytes], { type });
  }

  async function loadThree() {
    if (!isFile) {
      return import(new URL('assets/try-on/runtime/three/build/three.module.min.js', location.href).href);
    }
    const { core, module } = await loadOfflinePackage('three');
    const coreURL = scriptURL(core);
    const moduleURL = scriptURL(module.replaceAll('./three.core.min.js', coreURL));
    try {
      return await import(moduleURL);
    } finally {
      URL.revokeObjectURL(coreURL);
      URL.revokeObjectURL(moduleURL);
    }
  }

  async function localVisionFiles(kind) {
    const [vision, model] = await Promise.all([loadOfflinePackage('vision'), loadOfflinePackage(kind)]);
    const { worker, ...files } = vision;
    return { worker, files: { ...files, model } };
  }

  async function loadGarments() {
    if (isFile && Array.isArray(window.MERCHORA_TRYON_FILE_DATA)) {
      return window.MERCHORA_TRYON_FILE_DATA;
    }
    const response = await fetch(new URL('assets/try-on/garments.json', location.href));
    if (!response.ok) throw new Error('Katalog tidak tersedia.');
    return response.json();
  }

  window.MerchoraTryOnRuntime = { isFile, loadThree, loadGarments, localVisionFiles, scriptURL };
})();
