// Real-time interactive 3D holographic esports stage (zero dependencies).
// Pure 3D geometry & projection helpers are exported for Node unit tests.

export function buildIcosahedron(radius = 1) {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const norm = Math.sqrt(1 + t * t);
  const vertices = raw.map(([x, y, z]) => [
    (x / norm) * radius,
    (y / norm) * radius,
    (z / norm) * radius,
  ]);
  const edges = [];
  const edgeLenSq = Math.pow((2 / norm) * radius, 2);
  for (let i = 0; i < vertices.length; i += 1) {
    for (let j = i + 1; j < vertices.length; j += 1) {
      const dx = vertices[i][0] - vertices[j][0];
      const dy = vertices[i][1] - vertices[j][1];
      const dz = vertices[i][2] - vertices[j][2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (Math.abs(d2 - edgeLenSq) < edgeLenSq * 0.15) {
        edges.push([i, j]);
      }
    }
  }
  return { vertices, edges };
}

export function buildOctahedron(radius = 0.55) {
  const r = radius;
  const vertices = [
    [r, 0, 0], [-r, 0, 0],
    [0, r, 0], [0, -r, 0],
    [0, 0, r], [0, 0, -r],
  ];
  const edges = [
    [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 2], [1, 3], [1, 4], [1, 5],
    [2, 4], [4, 3], [3, 5], [5, 2],
  ];
  return { vertices, edges };
}

export function rotatePoint3D(point, rx = 0, ry = 0, rz = 0) {
  let [x, y, z] = point;
  // Rotate around X
  if (rx) {
    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    const ny = y * cx - z * sx;
    const nz = y * sx + z * cx;
    y = ny;
    z = nz;
  }
  // Rotate around Y
  if (ry) {
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const nx = x * cy + z * sy;
    const nz = -x * sy + z * cy;
    x = nx;
    z = nz;
  }
  // Rotate around Z
  if (rz) {
    const cz = Math.cos(rz);
    const sz = Math.sin(rz);
    const nx = x * cz - y * sz;
    const ny = x * sz + y * cz;
    x = nx;
    y = ny;
  }
  return [x, y, z];
}

export function project3D(point, width, height, fov = 420, cameraZ = 4.2) {
  const [x, y, z] = point;
  const depth = z + cameraZ;
  if (depth <= 0.15) return { x: width / 2, y: height / 2, scale: 0, depth, visible: false };
  const scale = fov / depth;
  return {
    x: width / 2 + x * scale,
    y: height / 2 - y * scale,
    scale,
    depth,
    visible: true,
  };
}

export function createStage3D(canvas, options = {}) {
  const reducedMotion = Boolean(options.reducedMotion);
  const ico = buildIcosahedron(1.18);
  const oct = buildOctahedron(0.62);

  // Build 3D orbital ring vertices.
  const ringPts = [];
  const ringSegs = 36;
  for (let i = 0; i < ringSegs; i += 1) {
    const a = (i / ringSegs) * Math.PI * 2;
    ringPts.push([Math.cos(a) * 1.72, 0, Math.sin(a) * 1.72]);
  }

  // Deterministic 3D particle field.
  const particles = [];
  for (let i = 0; i < 36; i += 1) {
    const angle = i * 2.39996;
    const rad = 1.2 + ((i * 37) % 100) / 30;
    particles.push({
      x: Math.cos(angle) * rad,
      y: (((i * 53) % 100) / 50 - 1) * 1.7,
      z: ((i * 71) % 100) / 14 - 2.5,
    });
  }

  let rafId = 0;
  let running = false;
  let lastTs = 0;
  let rotX = 0.25;
  let rotY = 0;
  let gridOffset = 0;
  let targetCamX = 0;
  let targetCamY = 0;
  let camX = 0;
  let camY = 0;
  let pulseScale = 0;
  let pulseColor = null;
  let missTilt = 0;
  let state = { playing: false, phase: 1, overdrive: false, combo: 0 };

  function syncSize() {
    if (!canvas || !canvas.parentElement) return null;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width: rect.width, height: rect.height };
  }

  function palette() {
    if (pulseColor === 'miss') {
      return { grid: 'rgba(251, 113, 133, 0.22)', wire: 'rgba(251, 113, 133, 0.48)', inner: 'rgba(253, 164, 175, 0.55)', ring: 'rgba(251, 113, 133, 0.35)' };
    }
    if (state.overdrive || pulseColor === 'gold') {
      return { grid: 'rgba(250, 204, 21, 0.2)', wire: 'rgba(250, 204, 21, 0.45)', inner: 'rgba(56, 189, 248, 0.65)', ring: 'rgba(250, 204, 21, 0.38)' };
    }
    if (pulseColor === 'chain') {
      return { grid: 'rgba(192, 132, 252, 0.22)', wire: 'rgba(192, 132, 252, 0.52)', inner: 'rgba(56, 189, 248, 0.6)', ring: 'rgba(192, 132, 252, 0.4)' };
    }
    if (state.phase === 3) {
      return { grid: 'rgba(56, 189, 248, 0.19)', wire: 'rgba(125, 211, 252, 0.42)', inner: 'rgba(192, 132, 252, 0.5)', ring: 'rgba(56, 189, 248, 0.32)' };
    }
    return { grid: 'rgba(56, 189, 248, 0.15)', wire: 'rgba(56, 189, 248, 0.34)', inner: 'rgba(125, 211, 252, 0.42)', ring: 'rgba(56, 189, 248, 0.24)' };
  }

  function drawFrame(dt) {
    const view = syncSize();
    if (!view) return;
    const { ctx, width, height } = view;
    ctx.clearRect(0, 0, width, height);

    // Geometry Wars readability rule: during active play, keep the 3D wireframe
    // dimmed (~42% opacity) and calm/static behind live targets so solid discs pop
    // with >= 4.5:1 contrast and zero background pulse/warp distraction.
    const inPlay = Boolean(state.playing);
    const speedMult = inPlay ? 0.08 : (state.overdrive ? 1.6 : 0.45);
    if (!reducedMotion) {
      rotY += dt * 0.45 * speedMult;
      rotX += dt * 0.22 * speedMult;
      if (!inPlay) {
        gridOffset = (gridOffset + dt * 1.15 * speedMult) % 1;
      }
      camX += ((inPlay ? 0 : targetCamX) - camX) * Math.min(1, dt * 6);
      camY += ((inPlay ? 0 : targetCamY) - camY) * Math.min(1, dt * 6);
      pulseScale = inPlay ? 0 : Math.max(0, pulseScale - dt * 2.8);
      missTilt = inPlay ? 0 : missTilt * Math.max(0, 1 - dt * 7);
      if (pulseScale < 0.05) pulseColor = null;
    }

    const pal = palette();
    const fov = Math.min(width, height) * 0.85;
    const camZ = 4.6 - pulseScale * 0.35;
    const horizonY = height * 0.52 + camY * 18;

    ctx.save();
    if (inPlay) ctx.globalAlpha = 0.38;

    // 1. Perspective 3D floor & ceiling horizon grid.
    ctx.save();
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    const cols = 12;
    for (let c = -cols; c <= cols; c += 1) {
      const worldX = c * 0.9 - camX * 1.2;
      const nearFloor = project3D([worldX, -1.9, 0.4], width, height, fov, camZ);
      const farFloor = project3D([worldX, -1.9, 10], width, height, fov, camZ);
      if (nearFloor.visible && farFloor.visible) {
        ctx.beginPath();
        ctx.moveTo(nearFloor.x, nearFloor.y);
        ctx.lineTo(farFloor.x, farFloor.y);
        ctx.stroke();
      }
      const nearCeil = project3D([worldX, 2.0, 0.4], width, height, fov, camZ);
      const farCeil = project3D([worldX, 2.0, 10], width, height, fov, camZ);
      if (nearCeil.visible && farCeil.visible) {
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.moveTo(nearCeil.x, nearCeil.y);
        ctx.lineTo(farCeil.x, farCeil.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    for (let r = 0; r < 10; r += 1) {
      const z = 0.6 + ((r + (1 - gridOffset)) * 0.95);
      const left = project3D([-cols * 0.9 - camX * 1.2, -1.9, z], width, height, fov, camZ);
      const right = project3D([cols * 0.9 - camX * 1.2, -1.9, z], width, height, fov, camZ);
      if (left.visible && right.visible) {
        ctx.globalAlpha = Math.max(0.08, 1 - z / 11);
        ctx.beginPath();
        ctx.moveTo(left.x, left.y);
        ctx.lineTo(right.x, right.y);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Subtle horizon glow.
    const hGlow = ctx.createRadialGradient(width / 2, horizonY, 10, width / 2, horizonY, width * 0.42);
    hGlow.addColorStop(0, state.overdrive ? 'rgba(250, 204, 21, 0.14)' : 'rgba(56, 189, 248, 0.11)');
    hGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = hGlow;
    ctx.fillRect(0, 0, width, height);

    // 2. 3D floating data particles.
    ctx.save();
    for (const p of particles) {
      if (!reducedMotion) {
        p.z -= dt * 1.1 * speedMult;
        if (p.z < -2.6) p.z = 5.4;
      }
      const proj = project3D([p.x - camX * 0.8, p.y - camY * 0.5, p.z], width, height, fov, camZ);
      if (proj.visible) {
        const alpha = Math.max(0.08, Math.min(0.55, 1 - (proj.depth / 10)));
        const r = Math.max(1, Math.min(3, proj.scale * 0.018));
        ctx.fillStyle = state.overdrive ? `rgba(250, 204, 21, ${alpha})` : `rgba(125, 211, 252, ${alpha})`;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 3. Rotating 3D holographic geometric prism (icosahedron + inner octahedron + 2 orbital rings).
    const modelScale = 1 + pulseScale * 0.22;
    const rx = rotX + camY * 0.35 + missTilt;
    const ry = rotY - camX * 0.45;
    const rz = missTilt * 0.6;

    // Orbital rings.
    ctx.save();
    ctx.strokeStyle = pal.ring;
    ctx.lineWidth = 1.25;
    for (let ringIdx = 0; ringIdx < 2; ringIdx += 1) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= ringPts.length; i += 1) {
        const base = ringPts[i % ringPts.length];
        const tilted = rotatePoint3D(
          [base[0] * modelScale, base[1] * modelScale, base[2] * modelScale],
          ringIdx === 0 ? rx * 0.8 + 0.6 : -rx * 0.7 - 0.5,
          ringIdx === 0 ? ry * 1.15 : -ry * 0.9,
          ringIdx === 0 ? 0.35 : -0.45
        );
        const proj = project3D([tilted[0] - camX * 0.4, tilted[1] - camY * 0.3, tilted[2] + 1.2], width, height, fov, camZ);
        if (proj.visible) {
          if (!started) {
            ctx.moveTo(proj.x, proj.y);
            started = true;
          } else {
            ctx.lineTo(proj.x, proj.y);
          }
        }
      }
      ctx.stroke();
    }
    ctx.restore();

    // Outer icosahedron wireframe.
    const projectedIco = ico.vertices.map((v) => {
      const r = rotatePoint3D([v[0] * modelScale, v[1] * modelScale, v[2] * modelScale], rx, ry, rz);
      return project3D([r[0] - camX * 0.4, r[1] - camY * 0.3, r[2] + 1.2], width, height, fov, camZ);
    });
    ctx.save();
    ctx.strokeStyle = pal.wire;
    ctx.lineWidth = 1.4;
    for (const [a, b] of ico.edges) {
      const pa = projectedIco[a];
      const pb = projectedIco[b];
      if (!pa.visible || !pb.visible) continue;
      ctx.globalAlpha = Math.max(0.18, Math.min(0.75, 1.3 - (pa.depth + pb.depth) / 14));
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    // Glowing icosahedron vertices.
    ctx.fillStyle = pal.inner;
    for (const p of projectedIco) {
      if (!p.visible) continue;
      ctx.globalAlpha = Math.max(0.22, Math.min(0.85, 1.4 - p.depth / 12));
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Inner counter-rotating octahedron core.
    const projectedOct = oct.vertices.map((v) => {
      const r = rotatePoint3D([v[0] * modelScale, v[1] * modelScale, v[2] * modelScale], -rx * 1.4, -ry * 1.6, rz);
      return project3D([r[0] - camX * 0.4, r[1] - camY * 0.3, r[2] + 1.2], width, height, fov, camZ);
    });
    ctx.save();
    ctx.strokeStyle = pal.inner;
    ctx.lineWidth = 1.5;
    for (const [a, b] of oct.edges) {
      const pa = projectedOct[a];
      const pb = projectedOct[b];
      if (!pa.visible || !pb.visible) continue;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();

    // Play-area radial dim vignette during active rounds so targets sit over a clean dark field.
    if (inPlay) {
      const vig = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.12, width / 2, height / 2, Math.max(width, height) * 0.68);
      vig.addColorStop(0, 'rgba(2, 6, 23, 0.34)');
      vig.addColorStop(1, 'rgba(2, 6, 23, 0.14)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function loop(ts) {
    if (!running) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    drawFrame(dt);
    if (!reducedMotion) {
      rafId = requestAnimationFrame(loop);
    }
  }

  return {
    start() {
      if (running) return;
      running = true;
      lastTs = 0;
      if (reducedMotion) {
        drawFrame(0);
      } else {
        rafId = requestAnimationFrame(loop);
      }
    },
    stop() {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    setPointer(nx, ny) {
      targetCamX = Math.max(-1, Math.min(1, (nx - 0.5) * 2));
      targetCamY = Math.max(-1, Math.min(1, (ny - 0.5) * 2));
    },
    setState(next) {
      state = { ...state, ...next };
      if (reducedMotion) drawFrame(0);
    },
    pulse(kind = 'hit') {
      pulseScale = kind === 'chain' || kind === 'gold' ? 1.0 : 0.65;
      pulseColor = kind;
      if (kind === 'miss') missTilt = 0.22;
      if (reducedMotion) drawFrame(0);
    },
  };
}
