(() => {
  const status = document.querySelector('#status');
  const scripts = [
    ...(location.protocol === 'file:' ? ['js/try-on-file-assets.js'] : []),
    'js/try-on-runtime.js',
    'js/try-on-measure.js',
    'js/try-on-occlusion.js',
    'js/try-on-fit.js',
    'js/try-on-tracking.js',
    'js/try-on.js',
  ];

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.onload = resolve;
      script.onerror = () => reject(new Error('Gagal memuat ' + src));
      document.body.appendChild(script);
    });
  }

  window.MerchoraTryOnLoadScript = loadScript;

  (async () => {
    try {
      for (const src of scripts) {
        await loadScript(src);
      }
    } catch (error) {
      console.error(error);
      status.textContent = 'Live Try-On gagal dimuat. Muat ulang halaman.';
    }
  })();
})();
