(() => {
  function createOcclusion(THREE) {
    // R = face or hair, G = bare skin. Use a single small texture for all garments.
    const uniforms = {
      labels: { value: null },
      strength: { value: 0 },
      head: { value: new THREE.Vector3() },
      face: { value: new THREE.Vector3() },
      hands: { value: [new THREE.Vector4(), new THREE.Vector4()] },
      offsets: { value: [new THREE.Vector2(), new THREE.Vector2()] },
    };
    let uploaded;
    function upload(mask) {
      if (uploaded === mask) return;
      const { width, height, labels } = mask;
      let tex = uniforms.labels.value;
      if (!tex || tex.image.width !== width || tex.image.height !== height) {
        tex?.dispose();
        tex = new THREE.DataTexture(new Uint8Array(labels.length * 2), width, height, THREE.RGFormat);
        tex.magFilter = tex.minFilter = THREE.LinearFilter;
        uniforms.labels.value = tex;
      }
      const data = tex.image.data;
      for (let i = 0; i < labels.length; i++) {
        data[2*i] = labels[i] === 1 || labels[i] === 3 ? 255 : 0;
        data[2*i+1] = labels[i] === 2 ? 255 : 0;
      }
      // Feather class boundaries in the small mask once, not in the camera frame.
      const row = width * 2;
      for (let i = row; i < data.length-row; i++) {
        const nearby = data[i-2] + data[i+2] + data[i-row] + data[i+row];
        data[i] = (nearby + 3*data[i]) / 7;
      }
      tex.needsUpdate = true;
      uploaded = mask;
    }

    function attachOcclusion(material) {
      material.forceSinglePass = true;
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = `
          uniform sampler2D labels;
          uniform float strength;
          uniform vec3 head, face;
          uniform vec4 hands[2];
          uniform vec2 offsets[2];
          float foreground(vec2 p) {
            vec2 size = vec2(1280., 720.);
            float span = head.z;
            // Hair labels sometimes bleed into dark shirts. Limit head occlusion
            // to the local head contour instead of cutting holes through the chest.
            float radius = length((p - face.xy) * vec2(.86, 1.)) / face.z;
            float cover = texture2D(labels, (p - head.xy) / size).r
              * (1. - smoothstep(.83, 1.13, radius));
            for (int i=0; i<2; i++) {
              vec2 rel = p - hands[i].xy;
              vec2 dir = hands[i].zw - hands[i].xy;
              float along = clamp(dot(rel,dir) / max(1.,dot(dir,dir)), 0., 1.);
              float dist = length(rel - dir*along) / span;
              if (dist < .255) {
                float skin = texture2D(labels, (p - offsets[i]) / size).g;
                cover = max(cover, skin * (1. - smoothstep(.175, .255, dist)));
              }
            }
            return strength * smoothstep(.08, .92, cover);
          }
        ` + shader.fragmentShader.replace('#include <alphamap_fragment>', `
          #include <alphamap_fragment>
          if (strength > 0.) diffuseColor.a *= 1. - foreground(vec2(gl_FragCoord.x, 720. - gl_FragCoord.y));
        `);
      };
    }

    function updateOcclusion(mask, pose, span, short, now) {
      const u = uniforms;
      u.strength.value = mask ? Math.min(1, Math.max(0, (825 - (now - mask.time)) / 200)) : 0;
      if (!u.strength.value) return;
      upload(mask);
      // Transport the last segmentation with the tracked face and wrists between updates.
      const dx = pose[0].x - mask.pose[0].x, dy = pose[0].y - mask.pose[0].y;
      const ears = Math.hypot(pose[7].x-pose[8].x, pose[7].y-pose[8].y);
      const radius = Math.min(span*.46, Math.max(span*.28, ears*.78));
      u.head.value.set(dx, dy, span);
      u.face.value.set(pose[0].x, pose[0].y-radius*.12, radius);
      for (let i = 0; i < 2; i++) {
        const elbow = pose[13+i], wrist = pose[15+i], old = mask.pose[15+i];
        const start = short && elbow.visibility > .5 ? elbow : wrist;
        const fingers = pose[19+i];
        const tipX = wrist.x + 1.28*(fingers.x-wrist.x);
        const tipY = wrist.y + 1.28*(fingers.y-wrist.y);
        const hand = u.hands.value[i];
        if (Math.min(old.visibility, wrist.visibility) < .36) hand.set(-500,-500,-500,-500);
        else hand.set(start.x, start.y, tipX, tipY);
        u.offsets.value[i].set(wrist.x - old.x, wrist.y - old.y);
      }
    }

    function clearOcclusion() {
      uploaded = null;
      uniforms.labels.value?.dispose();
      uniforms.labels.value = null;
      uniforms.strength.value = 0;
    }

    return { attachOcclusion, updateOcclusion, clearOcclusion };
  }

  self.MerchoraTryOn = self.MerchoraTryOn || {};
  self.MerchoraTryOn.createOcclusion = createOcclusion;
})();
