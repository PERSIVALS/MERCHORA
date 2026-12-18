(() => {
  const WIDTH = 1280, HEIGHT = 720;
  const CLOTHING = 4;
  const sampleAt = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  function shoulderFrame(pose) {
    const sides = [[12, 14, 16, 24], [11, 13, 15, 23]].sort((a, b) => pose[a[0]].x - pose[b[0]].x);
    const [left, right] = sides.map(side => pose[side[0]]);
    const span = length(left, right);
    if (span < 22) return null;
    const center = sampleAt(left, right, .5);
    const axis = { x: (right.x - left.x) / span, y: (right.y - left.y) / span };
    const hipPoints = sides.map(side => pose[side[3]]);
    const hip = sampleAt(...hipPoints, .5);
    const confidence = clamp((Math.min(...hipPoints.map(p => p.visibility)) - .32) / .43, 0, 1)
      * clamp((hip.y - center.y) / span - .42, 0, 1);
    const offset = sampleAt({ x: -axis.y, y: axis.x }, {
      x: clamp((hip.x - center.x) / span, -.85, .85) / 1.5,
      y: (hip.y - center.y) / Math.max(1, length(center, hip)),
    }, confidence);
    const norm = Math.hypot(offset.x, offset.y);
    const down = { x: offset.x / norm, y: offset.y / norm };
    const torso = span * (1.5 + confidence * (clamp(length(center, hip) / span, 1, 1.95) - 1.5));
    return { sides, center, axis, down, span, torso };
  }

  // Read contiguous clothing in both directions from a body landmark. Limits
  // prevent nearby arms, chairs, and other objects from becoming torso width.
  function clothingEdges(mask, point, normal, span, limit) {
    const step = Math.max(3.5, span * .024);
    const isClothing = offset => {
      const x = Math.round((point.x + normal.x * offset) * mask.width / WIDTH);
      const y = Math.round((point.y + normal.y * offset) * mask.height / HEIGHT);
      return x >= 0 && y >= 0 && x < mask.width && y < mask.height &&
        mask.labels[y * mask.width + x] === CLOTHING;
    };
    let origin = 0;
    if (!isClothing(0)) origin = [-step, step, -2 * step, 2 * step].find(isClothing);
    if (origin === undefined) return null;
    return [-1, 1].map(sign => {
      let edge = origin, misses = 0;
      for (let d = step; d <= span * limit && misses < 2; d += step) {
        const offset = origin + sign * d;
        if (isClothing(offset)) {
          edge = offset;
          misses = 0;
        } else misses++;
      }
      return Math.max(0, sign * edge / span);
    });
  }

  function medianPair(samples) {
    if (samples.length < 2) return null;
    return [0, 1].map(side => {
      const values = samples.map(s => s[side]).sort((a, b) => a - b);
      const middle = Math.floor(values.length / 2);
      return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
    });
  }

  function measureClothing(mask, pose, body, previous) {
    const { sides, center, axis, down, span, torso } = body;
    const byTorso = offsets => medianPair(offsets.map(fraction => {
      const at = { x: center.x + torso * fraction * down.x, y: center.y + torso * fraction * down.y };
      return clothingEdges(mask, at, axis, span, .66);
    }).filter(Boolean));
    const armWidth = (a, b, samples) => {
      const distance = length(a, b);
      if (a.visibility < .58 || b.visibility < .58 || distance < span * .20) return null;
      const normal = { x: (b.y - a.y) / distance, y: -(b.x - a.x) / distance };
      const edges = medianPair(samples.map(t => clothingEdges(mask, sampleAt(a, b, t), normal, span, .25)).filter(Boolean));
      if (!edges || Math.min(...edges) < .035 || Math.max(...edges) > .24) return null;
      return (edges[0] + edges[1]) / 2;
    };
    function soften(value, before, fallback, min, max) {
      const target = value == null ? fallback : clamp(value, min, max);
      return before == null ? target : before + (target - before) * (value == null ? .16 : .42);
    }
    // Scan above the shoulder joints, ignoring isolated pixels and the neck.
    function shoulderLift(side) {
      const heights = [];
      for (const fraction of [.28, .35, .42, .49]) {
        const across = (side ? 1 : -1) * fraction * span;
        let edge, gap = 0;
        for (let t = .07; t >= -.36; t -= .018) {
          const x = Math.floor((center.x + across*axis.x + t*span*down.x) * mask.width / WIDTH);
          const y = Math.floor((center.y + across*axis.y + t*span*down.y) * mask.height / HEIGHT);
          if (x < 0 || x >= mask.width || y < 0 || y >= mask.height) break;
          if (mask.labels[y*mask.width + x] === CLOTHING) {
            edge = -t;
            gap = 0;
          } else if (++gap > 2 && edge != null) break;
        }
        if (edge > 0) heights.push(edge);
      }
      heights.sort((a,b) => a-b);
      const lift = heights.length >= 2 ? heights[Math.floor(heights.length / 2)] : null;
      return soften(lift, previous?.lift[side], .15, .08, .29);
    }
    const chest = byTorso([.37, .44, .51]);
    const waist = byTorso([.69, .77, .85]);
    return {
      lift: [0, 1].map(shoulderLift),
      chest: [0, 1].map(i => soften(chest?.[i], previous?.chest[i], .49, .38, .63)),
      waist: [0, 1].map(i => soften(waist?.[i], previous?.waist[i], .49, .35, .63)),
      arms: sides.map(([shoulder, elbow, wrist], i) => [
        soften(armWidth(pose[shoulder], pose[elbow], [.39, .52, .65]), previous?.arms[i][0], .135, .09, .20),
        soften(armWidth(pose[elbow], pose[wrist], [.24, .38, .56]), previous?.arms[i][1], .115, .075, .17),
      ]),
    };
  }

  function angleCoverage(pose, body) {
    const depthGap = Math.abs(pose[11].z - pose[12].z);
    // A fixed z cutoff reacts differently when someone steps closer to the camera.
    const turn = depthGap / Math.max(.135, body.span / WIDTH);
    const t = clamp((turn - .85) / .75, 0, 1);
    return 1 - t * t * (3 - 2 * t);
  }

  self.MerchoraTryOn = self.MerchoraTryOn || {};
  self.MerchoraTryOn.measure = { shoulderFrame, measureClothing, angleCoverage };
})();
