import * as THREE from 'three';

export interface SchoolTextureLibrary {
  wallCorridor: THREE.CanvasTexture;
  wallClassroom: THREE.CanvasTexture;
  wallLab: THREE.CanvasTexture;
  wallWashroom: THREE.CanvasTexture;
  floorTerrazzo: THREE.CanvasTexture;
  floorClassroom: THREE.CanvasTexture;
  floorWashroom: THREE.CanvasTexture;
  floorOutdoor: THREE.CanvasTexture;
  ceilingPlaster: THREE.CanvasTexture;
  woodDesk: THREE.CanvasTexture;
  woodDoor: THREE.CanvasTexture;
  lockerSteel: THREE.CanvasTexture;
  ironGate: THREE.CanvasTexture;
  chalkboard: THREE.CanvasTexture;
  chalkboardExam: THREE.CanvasTexture;
  noticeBoard: THREE.CanvasTexture;
  posterPeriodic: THREE.CanvasTexture;
  posterTrig: THREE.CanvasTexture;
  posterDiscipline: THREE.CanvasTexture;
  posterTimetable: THREE.CanvasTexture;
  bookshelf: THREE.CanvasTexture;
  windowNight: THREE.CanvasTexture;
  wallClock: THREE.CanvasTexture;
  trophyCase: THREE.CanvasTexture;
  shadowDisc: THREE.CanvasTexture;
  bloodPool: THREE.CanvasTexture;
  bloodTrail: THREE.CanvasTexture;
  bloodHandprints: THREE.CanvasTexture;
  makeBloodTextTexture: (text: string) => THREE.CanvasTexture;
  makeSignTexture: (label: string, sub?: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function makeHiResCanvas(baseW: number, baseH: number, scale = 2): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = baseW * scale;
  c.height = baseH * scale;
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return [c, ctx];
}

function addGrime(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  alpha = 0.06
): void {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 8 + Math.random() * 44;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() > 0.3;
    g.addColorStop(
      0,
      dark ? `rgba(14, 18, 16, ${alpha})` : `rgba(218, 208, 186, ${alpha * 0.45})`
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function addCracks(ctx: CanvasRenderingContext2D, w: number, h: number, count: number): void {
  ctx.strokeStyle = 'rgba(18, 22, 20, 0.32)';
  ctx.lineWidth = 0.9;
  for (let i = 0; i < count; i++) {
    let x = Math.random() * w;
    let y = Math.random() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 4 + Math.floor(Math.random() * 5);
    for (let s = 0; s < segs; s++) {
      x += (Math.random() - 0.5) * 32;
      y += 10 + Math.random() * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

export function createSchoolTextures(renderer: THREE.WebGLRenderer): SchoolTextureLibrary {
  // Higher anisotropic filtering keeps angled floor/wall textures crisp at virtually zero frame cost
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposables: THREE.Texture[] = [];
  const track = (t: THREE.CanvasTexture): THREE.CanvasTexture => {
    disposables.push(t);
    return t;
  };

  // 1. Razor-sharp 1024x1024 weathered Indian school two-tone walls
  const makeTwoToneWall = (
    upper: string,
    lower: string,
    stripe: string,
    peelColor: string
  ): THREE.CanvasTexture => {
    const [c, ctx] = makeHiResCanvas(512, 512, 2);
    ctx.fillStyle = upper;
    ctx.fillRect(0, 0, 512, 306);

    for (let x = 0; x < 512; x += 4) {
      ctx.fillStyle =
        x % 8 === 0 ? 'rgba(255,255,240,0.025)' : 'rgba(10,14,12,0.032)';
      ctx.fillRect(x, 0, 2, 306);
    }
    // Fine plaster stipple
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,235,0.045)' : 'rgba(12,16,14,0.05)';
      ctx.fillRect(Math.random() * 512, Math.random() * 306, 1.5, 1.5);
    }

    // Lower institutional oil-painted dado
    ctx.fillStyle = lower;
    ctx.fillRect(0, 306, 512, 206);
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = 'rgba(12, 16, 14, 0.14)';
      ctx.fillRect(Math.random() * 512, 320 + Math.random() * 165, 16 + Math.random() * 64, 1.5);
    }

    // Crisp painted border stripe & top highlight
    ctx.fillStyle = stripe;
    ctx.fillRect(0, 298, 512, 12);
    ctx.fillStyle = 'rgba(220, 214, 196, 0.16)';
    ctx.fillRect(0, 296, 512, 2.5);

    // Peeling plaster patches near ceiling & dado line
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = peelColor;
      ctx.beginPath();
      const px = Math.random() * 512;
      const py = i % 2 === 0 ? 12 + Math.random() * 65 : 260 + Math.random() * 44;
      ctx.ellipse(px, py, 9 + Math.random() * 22, 5 + Math.random() * 12, Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }

    // Ceiling damp shadow
    const topGrad = ctx.createLinearGradient(0, 0, 0, 108);
    topGrad.addColorStop(0, 'rgba(12, 16, 14, 0.56)');
    topGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, 512, 108);

    // Fine damp streaks
    for (let i = 0; i < 28; i++) {
      const sx = Math.random() * 512;
      ctx.fillStyle = 'rgba(12, 18, 16, 0.13)';
      ctx.fillRect(sx, 0, 1.5 + Math.random() * 5, 50 + Math.random() * 200);
    }

    addGrime(ctx, 512, 512, 130, 0.12);
    addCracks(ctx, 512, 300, 9);

    // Skirting / baseboard
    ctx.fillStyle = '#141917';
    ctx.fillRect(0, 480, 512, 32);
    const bg = ctx.createLinearGradient(0, 415, 0, 482);
    bg.addColorStop(0, 'rgba(0,0,0,0)');
    bg.addColorStop(1, 'rgba(4,6,5,0.68)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 415, 512, 67);
    return track(finalizeTex(c, maxAniso, 2, 1));
  };

  const wallCorridor = makeTwoToneWall('#8c8676', '#22332c', '#121c18', 'rgba(84, 78, 66, 0.42)');
  const wallClassroom = makeTwoToneWall('#928d7a', '#2c382f', '#18201a', 'rgba(92, 86, 72, 0.36)');
  const wallLab = makeTwoToneWall('#838d8a', '#223238', '#121c21', 'rgba(72, 80, 80, 0.36)');

  // 2. Crisp 1024x1024 Washroom tiled wall
  const wallWashroom = (() => {
    const [c, ctx] = makeHiResCanvas(512, 512, 2);
    ctx.fillStyle = '#5c6668';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const lower = y >= 256;
        const tint = ((x + y) / 64) % 2 === 0 ? 7 : -7;
        ctx.fillStyle = lower
          ? `rgb(${56 + tint}, ${74 + tint}, ${80 + tint})`
          : `rgb(${124 + tint}, ${134 + tint}, ${134 + tint})`;
        ctx.fillRect(x + 1.5, y + 1.5, 61, 61);
        // Subtle ceramic bevel highlight
        ctx.strokeStyle = 'rgba(220,232,232,0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 3, y + 3, 58, 58);
      }
    }
    ctx.fillStyle = '#1c262a';
    ctx.fillRect(0, 252, 512, 8);
    addGrime(ctx, 512, 512, 145, 0.14);
    addCracks(ctx, 512, 512, 6);
    return track(finalizeTex(c, maxAniso, 3, 1));
  })();

  // 3. Razor-sharp 1024x1024 Kota/Terrazzo corridor floor
  const floorTerrazzo = (() => {
    const [c, ctx] = makeHiResCanvas(512, 512, 2);
    ctx.fillStyle = '#2d2b27';
    ctx.fillRect(0, 0, 512, 512);
    for (let ty = 0; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#57534a' : '#44413a';
        ctx.fillRect(tx * 128 + 2.5, ty * 128 + 2.5, 123, 123);
        ctx.strokeStyle = 'rgba(222, 214, 196, 0.1)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx * 128 + 4.5, ty * 128 + 4.5, 119, 119);
      }
    }
    const chipColors = ['#b8b09c', '#3c3932', '#dad2bc', '#655748', '#989283', '#262521'];
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = chipColors[i % chipColors.length];
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.4 + Math.random() * 2.6, 1.2 + Math.random() * 2.4);
    }
    addGrime(ctx, 512, 512, 90, 0.1);
    return track(finalizeTex(c, maxAniso, 10, 4));
  })();

  // Crisp 1024x1024 classroom tile floor
  const floorClassroom = (() => {
    const [c, ctx] = makeHiResCanvas(512, 512, 2);
    ctx.fillStyle = '#3f3d37';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        const shift = ((x + y) / 128) % 2 === 0 ? 6 : -6;
        ctx.fillStyle = `rgb(${100 + shift}, ${96 + shift}, ${87 + shift})`;
        ctx.fillRect(x + 2, y + 2, 124, 124);
        ctx.strokeStyle = 'rgba(215, 208, 190, 0.08)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 4, y + 4, 120, 120);
      }
    }
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = 'rgba(18, 16, 14, 0.18)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
    }
    addGrime(ctx, 512, 512, 115, 0.09);
    return track(finalizeTex(c, maxAniso, 4, 4));
  })();

  // Crisp 512x512 washroom mosaic floor
  const floorWashroom = (() => {
    const [c, ctx] = makeHiResCanvas(256, 256, 2);
    ctx.fillStyle = '#293235';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#5c727a' : '#7b8c91';
        ctx.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
      }
    }
    addGrime(ctx, 256, 256, 65, 0.13);
    return track(finalizeTex(c, maxAniso, 5, 5));
  })();

  // Outdoor asphalt 512x512
  const floorOutdoor = (() => {
    const [c, ctx] = makeHiResCanvas(512, 512, 1);
    ctx.fillStyle = '#22282b';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2800; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92,104,114,0.24)' : 'rgba(8,10,12,0.34)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2.5, 2.5);
    }
    addGrime(ctx, 512, 512, 40, 0.12);
    return track(finalizeTex(c, maxAniso, 8, 8));
  })();

  // Ceiling plaster 512x512
  const ceilingPlaster = (() => {
    const [c, ctx] = makeHiResCanvas(512, 512, 1);
    ctx.fillStyle = '#8b887e';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = 'rgba(52, 48, 36, 0.22)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(
        60 + Math.random() * 390,
        60 + Math.random() * 390,
        35 + Math.random() * 50,
        24 + Math.random() * 35,
        Math.random(),
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    addGrime(ctx, 512, 512, 100, 0.12);
    return track(finalizeTex(c, maxAniso, 6, 4));
  })();

  // Sharp 512x512 wood desk grain
  const woodDesk = (() => {
    const [c, ctx] = makeHiResCanvas(256, 256, 2);
    ctx.fillStyle = '#6c4b30';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle = `rgba(34, 18, 8, ${0.08 + Math.random() * 0.16})`;
      ctx.fillRect(0, y, 256, 0.9 + Math.random() * 1.4);
    }
    ctx.strokeStyle = 'rgba(18, 12, 8, 0.34)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 36; i++) {
      ctx.beginPath();
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.random() * 44 - 22, y + Math.random() * 10 - 5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(20, 32, 65, 0.18)';
    ctx.fillRect(36, 82, 42, 6);
    ctx.fillRect(156, 182, 24, 5);
    return track(finalizeTex(c, maxAniso));
  })();

  // Sharp 512x1024 wooden classroom door
  const woodDoor = (() => {
    const [c, ctx] = makeHiResCanvas(256, 512, 2);
    ctx.fillStyle = '#563b25';
    ctx.fillRect(0, 0, 256, 512);
    for (let x = 0; x < 256; x += 4) {
      ctx.fillStyle = 'rgba(26, 15, 7, 0.12)';
      ctx.fillRect(x, 0, 1.5, 512);
    }
    ctx.strokeStyle = '#2a1b10';
    ctx.lineWidth = 10;
    ctx.strokeRect(22, 24, 212, 200);
    ctx.strokeRect(22, 248, 212, 236);
    ctx.fillStyle = '#47301e';
    ctx.fillRect(34, 36, 188, 176);
    ctx.fillRect(34, 260, 188, 212);
    ctx.fillStyle = '#213136';
    ctx.fillRect(42, 48, 172, 82);
    ctx.fillStyle = 'rgba(165, 195, 195, 0.14)';
    ctx.fillRect(42, 48, 172, 26);
    ctx.strokeStyle = '#181e20';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 48);
    ctx.lineTo(128, 130);
    ctx.stroke();
    ctx.fillStyle = '#2d2d2a';
    ctx.fillRect(0, 470, 256, 42);
    addGrime(ctx, 256, 512, 45, 0.12);
    return track(finalizeTex(c, maxAniso));
  })();

  // Sharp 512x1024 Godrej steel almirah / locker
  const lockerSteel = (() => {
    const [c, ctx] = makeHiResCanvas(256, 512, 2);
    ctx.fillStyle = '#4d585d';
    ctx.fillRect(0, 0, 256, 512);
    const rust = ctx.createLinearGradient(0, 410, 0, 512);
    rust.addColorStop(0, 'rgba(78, 36, 18, 0)');
    rust.addColorStop(1, 'rgba(66, 28, 12, 0.55)');
    ctx.fillStyle = rust;
    ctx.fillRect(0, 410, 256, 102);

    ctx.strokeStyle = '#262e32';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 496);
    ctx.fillStyle = '#1c2225';
    ctx.fillRect(126, 16, 4, 480);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = '#191f22';
      ctx.fillRect(36, 58 + i * 16, 76, 7);
      ctx.fillRect(144, 58 + i * 16, 76, 7);
      ctx.fillRect(36, 344 + i * 16, 76, 7);
      ctx.fillRect(144, 344 + i * 16, 76, 7);
    }
    ctx.fillStyle = '#a4adb2';
    ctx.fillRect(112, 224, 12, 54);
    ctx.fillRect(134, 224, 12, 54);
    ctx.fillStyle = '#26282a';
    ctx.beginPath();
    ctx.arc(138, 260, 4, 0, Math.PI * 2);
    ctx.fill();
    addGrime(ctx, 256, 512, 55, 0.13);
    return track(finalizeTex(c, maxAniso));
  })();

  // Iron collapsible gate 512x512
  const ironGate = (() => {
    const [c, ctx] = makeHiResCanvas(512, 512, 1);
    ctx.clearRect(0, 0, 512, 512);
    ctx.fillStyle = '#1f2428';
    ctx.fillRect(0, 0, 512, 24);
    ctx.fillRect(0, 242, 512, 20);
    ctx.fillRect(0, 486, 512, 26);
    for (let x = 0; x < 512; x += 48) {
      ctx.fillStyle = '#262d32';
      ctx.fillRect(x, 0, 14, 512);
      ctx.strokeStyle = '#181c1f';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(x + 7, 24);
      ctx.lineTo(x + 41, 242);
      ctx.lineTo(x + 7, 486);
      ctx.stroke();
    }
    return track(finalizeTex(c, maxAniso));
  })();

  // 4. Ultra-sharp 2048x1024 Chalkboard
  const chalkboard = (() => {
    const [c, ctx] = makeHiResCanvas(1024, 512, 2);
    ctx.fillStyle = '#14261f';
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = 'rgba(220, 234, 224, 0.036)';
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * 1024,
        Math.random() * 512,
        45 + Math.random() * 115,
        18 + Math.random() * 42,
        Math.random(),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(238, 242, 238, 0.9)';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('CLASS X — MATHEMATICS', 56, 74);
    ctx.fillStyle = 'rgba(235, 240, 235, 0.7)';
    ctx.font = '22px monospace';
    ctx.fillText('Date: 14 / 11    Period: LAST', 640, 72);

    ctx.fillStyle = 'rgba(238, 242, 238, 0.85)';
    ctx.font = '30px monospace';
    ctx.fillText('aₙ = a + (n − 1)d', 56, 154);
    ctx.fillText('sin²θ + cos²θ = 1', 500, 154);
    ctx.fillText('D = b² − 4ac', 56, 224);
    ctx.fillText('x = [−b ± √D] / 2a', 500, 224);

    ctx.strokeStyle = 'rgba(228, 235, 228, 0.78)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(860, 290);
    ctx.lineTo(956, 290);
    ctx.lineTo(956, 165);
    ctx.closePath();
    ctx.stroke();
    ctx.font = '18px monospace';
    ctx.fillText('θ', 874, 282);
    ctx.fillText('H', 892, 220);

    ctx.fillStyle = 'rgba(244, 198, 118, 0.94)';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('SUBMIT LAB MANUAL TODAY!', 140, 368);
    ctx.font = '26px sans-serif';
    ctx.fillStyle = 'rgba(226, 128, 122, 0.85)';
    ctx.fillText('NO EXCUSES.  — ANKIT SIR', 250, 428);

    ctx.strokeStyle = '#4c321c';
    ctx.lineWidth = 24;
    ctx.strokeRect(0, 0, 1024, 512);
    return track(finalizeTex(c, maxAniso));
  })();

  const chalkboardExam = (() => {
    const [c, ctx] = makeHiResCanvas(1024, 512, 1);
    ctx.fillStyle = '#12221c';
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = 'rgba(220, 232, 225, 0.032)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * 1024, Math.random() * 512, 60, 25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#4a311c';
    ctx.lineWidth = 22;
    ctx.strokeRect(0, 0, 1024, 512);
    return track(finalizeTex(c, maxAniso));
  })();

  // 5. Crisp 1024x512 Noticeboard
  const noticeBoard = (() => {
    const [c, ctx] = makeHiResCanvas(512, 256, 2);
    ctx.fillStyle = '#684c30';
    ctx.fillRect(0, 0, 512, 256);
    addGrime(ctx, 512, 256, 35, 0.14);
    ctx.strokeStyle = '#312012';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, 512, 256);
    const sheets = [
      { x: 32, y: 28, w: 122, h: 162, rot: -0.04, bg: '#dfd8c3', title: 'NOTICE', l1: 'Class X Maths', l2: 'Lab Manual', l3: 'DUE NOW!' },
      { x: 184, y: 26, w: 136, h: 178, rot: 0.025, bg: '#cdd5cd', title: 'TIMETABLE', l1: '1. Maths', l2: '2. Science', l3: '3. Maths' },
      { x: 348, y: 36, w: 130, h: 158, rot: -0.03, bg: '#e3d9c5', title: 'CIRCULAR', l1: 'Late students', l2: 'report to', l3: 'Staff Room' },
    ];
    for (const s of sheets) {
      ctx.save();
      ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
      ctx.rotate(s.rot);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-s.w / 2 + 4, -s.h / 2 + 4, s.w, s.h);
      ctx.fillStyle = s.bg;
      ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
      ctx.fillStyle = '#a03030';
      ctx.beginPath();
      ctx.arc(0, -s.h / 2 + 9, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#202020';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(s.title, -s.w / 2 + 12, -s.h / 2 + 34);
      ctx.font = '12px sans-serif';
      ctx.fillText(s.l1, -s.w / 2 + 12, -s.h / 2 + 66);
      ctx.fillText(s.l2, -s.w / 2 + 12, -s.h / 2 + 90);
      ctx.fillText(s.l3, -s.w / 2 + 12, -s.h / 2 + 114);
      ctx.restore();
    }
    return track(finalizeTex(c, maxAniso));
  })();

  // Crisp 512x768 Posters
  const makePoster = (title: string, lines: string[], bg: string, fg: string): THREE.CanvasTexture => {
    const [c, ctx] = makeHiResCanvas(256, 384, 2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 232, 360);
    ctx.fillStyle = fg;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 128, 66);
    ctx.font = '18px monospace';
    lines.forEach((l, i) => ctx.fillText(l, 128, 128 + i * 38));
    addGrime(ctx, 256, 384, 34, 0.1);
    return track(finalizeTex(c, maxAniso));
  };

  const posterPeriodic = makePoster(
    'PERIODIC TABLE',
    ['H   He', 'Li Be B C N O', 'Na Mg Al Si P', 'K  Ca  Fe  Cu', 'Isopropyl: C₃H₈O'],
    '#ccd2c6',
    '#1f323c'
  );
  const posterTrig = makePoster(
    'TRIGONOMETRY',
    ['sin 30° = 1/2', 'cos 60° = 1/2', 'tan 45° = 1', 'sin 60° = √3/2', 'sec²θ − tan²θ = 1'],
    '#d9d3bc',
    '#28362a'
  );
  const posterDiscipline = makePoster(
    'SILENCE PLEASE',
    ['Submit Lab', 'Manuals on', 'Time.', '— Principal', 'DELHI PUBLIC SCHOOL'],
    '#d5cab2',
    '#5e2020'
  );
  const posterTimetable = makePoster(
    'CLASS X-A',
    ['MON: MATHS', 'TUE: SCIENCE', 'WED: MATHS', 'THU: COMP LAB', 'FRI: EXAM'],
    '#ccd1ca',
    '#252e33'
  );

  // 6. Crisp 1024x1024 Packed Library Bookshelf
  const bookshelf = (() => {
    const [c, ctx] = makeHiResCanvas(512, 512, 2);
    ctx.fillStyle = '#2a1d12';
    ctx.fillRect(0, 0, 512, 512);
    const spineColors = ['#4d2222', '#23382c', '#293242', '#5c4628', '#3c2b3b', '#52493d', '#2d3f3c'];
    for (let row = 0; row < 5; row++) {
      const sy = row * 100 + 8;
      ctx.fillStyle = '#4e3520';
      ctx.fillRect(0, sy + 80, 512, 16);
      let bx = 10;
      while (bx < 492) {
        const bw = 12 + Math.floor(Math.random() * 14);
        const bh = 58 + Math.floor(Math.random() * 20);
        if (Math.random() < 0.08) {
          bx += 22;
          continue;
        }
        ctx.fillStyle = spineColors[Math.floor(Math.random() * spineColors.length)];
        ctx.fillRect(bx, sy + 80 - bh, bw - 1, bh);
        ctx.fillStyle = 'rgba(215, 200, 165, 0.3)';
        ctx.fillRect(bx + 2, sy + 80 - bh + 12, bw - 5, 3);
        ctx.fillRect(bx + 2, sy + 80 - 16, bw - 5, 2);
        bx += bw;
      }
    }
    ctx.strokeStyle = '#382515';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, 512, 512);
    addGrime(ctx, 512, 512, 55, 0.14);
    return track(finalizeTex(c, maxAniso));
  })();

  // 7. Crisp 512x512 Night Window with iron grilles
  const windowNight = (() => {
    const [c, ctx] = makeHiResCanvas(256, 256, 2);
    const sky = ctx.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, '#132233');
    sky.addColorStop(0.65, '#1e3247');
    sky.addColorStop(1, '#101a24');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 256);
    const mg = ctx.createRadialGradient(190, 56, 6, 190, 56, 78);
    mg.addColorStop(0, 'rgba(195, 220, 250, 0.45)');
    mg.addColorStop(1, 'rgba(195, 220, 250, 0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#0d1112';
    for (let x = 28; x < 256; x += 40) ctx.fillRect(x, 0, 7, 256);
    for (let y = 52; y < 256; y += 64) ctx.fillRect(0, y, 256, 7);
    ctx.strokeStyle = '#2d2016';
    ctx.lineWidth = 18;
    ctx.strokeRect(0, 0, 256, 256);
    return track(finalizeTex(c, maxAniso));
  })();

  // 8. Crisp 256x256 Frozen Wall Clock (11:47 PM)
  const wallClock = (() => {
    const [c, ctx] = makeHiResCanvas(128, 128, 2);
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = '#181a1a';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d6cfc0';
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = '#1e1e1e';
      ctx.lineWidth = i % 3 === 0 ? 3.5 : 1.8;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
      ctx.lineTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48);
      ctx.stroke();
    }
    ctx.strokeStyle = '#181818';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(-1.72) * 26, 64 + Math.sin(-1.72) * 26);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(-2.85) * 38, 64 + Math.sin(-2.85) * 38);
    ctx.stroke();
    ctx.fillStyle = '#8c1d18';
    ctx.beginPath();
    ctx.arc(64, 64, 4, 0, Math.PI * 2);
    ctx.fill();
    return track(finalizeTex(c, maxAniso));
  })();

  // 9. Crisp 512x768 Trophy Cabinet
  const trophyCase = (() => {
    const [c, ctx] = makeHiResCanvas(256, 384, 2);
    ctx.fillStyle = '#201812';
    ctx.fillRect(0, 0, 256, 384);
    for (let r = 0; r < 3; r++) {
      const y = 36 + r * 112;
      ctx.fillStyle = '#3b2919';
      ctx.fillRect(16, y + 76, 224, 10);
      for (let t = 0; t < 3; t++) {
        const tx = 44 + t * 68;
        ctx.fillStyle = t === 1 ? '#b89444' : '#8d9699';
        ctx.fillRect(tx + 8, y + 58, 16, 18);
        ctx.beginPath();
        ctx.arc(tx + 16, y + 40, 14, 0, Math.PI);
        ctx.fill();
        ctx.fillRect(tx + 2, y + 26, 28, 16);
      }
    }
    ctx.fillStyle = 'rgba(170, 200, 205, 0.09)';
    ctx.fillRect(16, 16, 224, 352);
    ctx.strokeStyle = '#47301e';
    ctx.lineWidth = 16;
    ctx.strokeRect(0, 0, 256, 384);
    return track(finalizeTex(c, maxAniso));
  })();

  // Contact shadow disc
  const shadowDisc = (() => {
    const [c, ctx] = makeHiResCanvas(128, 128, 1);
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(0,0,0,0.75)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return track(finalizeTex(c, maxAniso));
  })();

  // Crisp 1024x256 Room Signage Plates
  const makeSignTexture = (label: string, sub?: string): THREE.CanvasTexture => {
    const [c, ctx] = makeHiResCanvas(512, 128, 2);
    ctx.fillStyle = '#183329';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#c4a259';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#ece3cc';
    ctx.textAlign = 'center';
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText(label, 256, sub ? 62 : 76);
    if (sub) {
      ctx.fillStyle = '#c4a259';
      ctx.font = '600 20px sans-serif';
      ctx.fillText(sub, 256, 98);
    }
    return track(finalizeTex(c, maxAniso));
  };

  // Nightmare Gore 1: Irregular dark-crimson floor puddle & splatters
  const bloodPool = (() => {
    const [c, ctx] = makeHiResCanvas(512, 512, 1);
    ctx.clearRect(0, 0, 512, 512);
    // Main layered dried clots
    for (let layer = 0; layer < 4; layer++) {
      const rBase = 135 - layer * 26;
      const g = ctx.createRadialGradient(256, 256, rBase * 0.1, 256, 256, rBase * 1.15);
      g.addColorStop(0, layer < 2 ? 'rgba(62, 4, 5, 0.92)' : 'rgba(98, 7, 8, 0.88)');
      g.addColorStop(0.68, 'rgba(84, 6, 7, 0.78)');
      g.addColorStop(1, 'rgba(52, 2, 3, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i <= 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        const wobble = 0.76 + Math.sin(ang * 3 + layer * 1.7) * 0.18 + Math.cos(ang * 5 - layer) * 0.12;
        const rx = 256 + Math.cos(ang) * rBase * wobble;
        const ry = 256 + Math.sin(ang) * rBase * (wobble * 0.92);
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
    }
    // Splatter droplets radiating outward
    for (let i = 0; i < 65; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 70 + Math.random() * 175;
      const r = 2 + Math.random() * 14;
      ctx.fillStyle = Math.random() > 0.4 ? 'rgba(92, 6, 8, 0.82)' : 'rgba(48, 3, 4, 0.88)';
      ctx.beginPath();
      ctx.ellipse(
        256 + Math.cos(ang) * dist,
        256 + Math.sin(ang) * dist,
        r * (1 + Math.random() * 0.9),
        r * 0.75,
        ang,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    return track(finalizeTex(c, maxAniso));
  })();

  // Nightmare Gore 2: Smeared body-drag streak & bloody smears for corridors
  const bloodTrail = (() => {
    const [c, ctx] = makeHiResCanvas(512, 256, 1);
    ctx.clearRect(0, 0, 512, 256);
    for (let s = 0; s < 5; s++) {
      const yBase = 62 + s * 32 + (Math.random() - 0.5) * 14;
      const g = ctx.createLinearGradient(0, yBase, 512, yBase);
      g.addColorStop(0, 'rgba(68, 4, 6, 0)');
      g.addColorStop(0.16, 'rgba(86, 5, 7, 0.78)');
      g.addColorStop(0.55, 'rgba(112, 8, 10, 0.84)');
      g.addColorStop(0.88, 'rgba(64, 4, 5, 0.6)');
      g.addColorStop(1, 'rgba(45, 2, 3, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 10 + Math.random() * 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, yBase);
      ctx.bezierCurveTo(150, yBase + (Math.random() - 0.5) * 26, 340, yBase + (Math.random() - 0.5) * 22, 498, yBase + (Math.random() - 0.5) * 16);
      ctx.stroke();
    }
    // Fine splatter specks along drag edges
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = Math.random() > 0.3 ? 'rgba(98, 7, 9, 0.78)' : 'rgba(52, 3, 4, 0.86)';
      ctx.beginPath();
      ctx.arc(Math.random() * 512, 24 + Math.random() * 208, 1.5 + Math.random() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    return track(finalizeTex(c, maxAniso));
  })();

  // Nightmare Gore 3: Smeared wall handprints & long dripping blood runs
  const bloodHandprints = (() => {
    const [c, ctx] = makeHiResCanvas(512, 512, 1);
    ctx.clearRect(0, 0, 512, 512);
    const drawHand = (hx: number, hy: number, scale: number, rot: number) => {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(104, 8, 9, 0.88)';
      // Palm
      ctx.beginPath();
      ctx.ellipse(0, 20, 32, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      // 5 fingers dragged slightly upward
      const fingers: Array<[number, number, number, number]> = [
        [-28, -14, 9, 28],
        [-14, -36, 8, 38],
        [2, -42, 8.5, 42],
        [18, -34, 8, 36],
        [32, -16, 7.5, 28],
      ];
      for (const [fx, fy, fw, fh] of fingers) {
        ctx.beginPath();
        ctx.ellipse(fx, fy, fw, fh, (fx * 0.008), 0, Math.PI * 2);
        ctx.fill();
      }
      // Vertical drips below handprint
      for (let d = 0; d < 6; d++) {
        const dx = -24 + d * 10 + (Math.random() - 0.5) * 6;
        const dh = 40 + Math.random() * 140;
        ctx.fillStyle = 'rgba(84, 5, 6, 0.78)';
        ctx.fillRect(dx, 35, 3 + Math.random() * 5, dh);
        ctx.beginPath();
        ctx.arc(dx + 2.5, 35 + dh, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    drawHand(175, 165, 1.1, -0.18);
    drawHand(335, 225, 0.92, 0.22);
    // Horizontal streak smear
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(88, 6, 8, 0.58)';
      ctx.beginPath();
      ctx.arc(80 + Math.random() * 350, 90 + Math.random() * 340, 2 + Math.random() * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    return track(finalizeTex(c, maxAniso));
  })();

  // Nightmare Gore 4: Scratched dripping crimson warning text on walls
  const makeBloodTextTexture = (text: string): THREE.CanvasTexture => {
    const [c, ctx] = makeHiResCanvas(512, 256, 1);
    ctx.clearRect(0, 0, 512, 256);
    ctx.textAlign = 'center';
    ctx.font = 'bold 74px Georgia, serif';
    ctx.fillStyle = 'rgba(130, 8, 10, 0.92)';
    ctx.fillText(text, 256, 118);
    ctx.strokeStyle = 'rgba(54, 2, 4, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeText(text, 256, 118);
    // Dripping trails beneath letters
    for (let i = 0; i < 24; i++) {
      const dx = 65 + Math.random() * 380;
      const dy = 112 + Math.random() * 14;
      const dh = 18 + Math.random() * 98;
      ctx.fillStyle = Math.random() > 0.35 ? 'rgba(110, 7, 9, 0.82)' : 'rgba(65, 3, 5, 0.88)';
      ctx.fillRect(dx, dy, 2.5 + Math.random() * 4, dh);
      ctx.beginPath();
      ctx.arc(dx + 2, dy + dh, 3 + Math.random() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return track(finalizeTex(c, maxAniso));
  };

  return {
    wallCorridor,
    wallClassroom,
    wallLab,
    wallWashroom,
    floorTerrazzo,
    floorClassroom,
    floorWashroom,
    floorOutdoor,
    ceilingPlaster,
    woodDesk,
    woodDoor,
    lockerSteel,
    ironGate,
    chalkboard,
    chalkboardExam,
    noticeBoard,
    posterPeriodic,
    posterTrig,
    posterDiscipline,
    posterTimetable,
    bookshelf,
    windowNight,
    wallClock,
    trophyCase,
    shadowDisc,
    bloodPool,
    bloodTrail,
    bloodHandprints,
    makeBloodTextTexture,
    makeSignTexture,
    dispose: () => {
      disposables.forEach((t) => t.dispose());
    },
  };
}
