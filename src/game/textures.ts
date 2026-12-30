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
  shadowDisc: THREE.CanvasTexture;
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
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function addGrime(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, alpha = 0.06): void {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 6 + Math.random() * 40;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() > 0.35;
    g.addColorStop(0, dark ? `rgba(18, 22, 18, ${alpha})` : `rgba(210, 200, 180, ${alpha * 0.5})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createSchoolTextures(renderer: THREE.WebGLRenderer): SchoolTextureLibrary {
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const disposables: THREE.Texture[] = [];
  const track = (t: THREE.CanvasTexture): THREE.CanvasTexture => {
    disposables.push(t);
    return t;
  };

  // 1. Iconic Indian school corridor wall (lower dark teal/green wainscot + upper faded cream plaster)
  const makeTwoToneWall = (upper: string, lower: string, stripe: string): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = upper;
    ctx.fillRect(0, 0, 512, 310);
    ctx.fillStyle = lower;
    ctx.fillRect(0, 310, 512, 202);
    ctx.fillStyle = stripe;
    ctx.fillRect(0, 304, 512, 10);
    // Subtle peeling plaster & damp streaks
    addGrime(ctx, 512, 512, 110, 0.14);
    for (let i = 0; i < 20; i++) {
      const sx = Math.random() * 512;
      ctx.fillStyle = 'rgba(14, 18, 14, 0.16)';
      ctx.fillRect(sx, 0, 4 + Math.random() * 8, 60 + Math.random() * 210);
    }
    // Baseboard grime
    const bg = ctx.createLinearGradient(0, 410, 0, 512);
    bg.addColorStop(0, 'rgba(0,0,0,0)');
    bg.addColorStop(1, 'rgba(6,8,6,0.72)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 410, 512, 102);
    return track(finalizeTex(c, maxAniso, 2, 1));
  };

  const wallCorridor = makeTwoToneWall('#7f7a6d', '#24332d', '#151f1b');
  const wallClassroom = makeTwoToneWall('#878271', '#2f3a31', '#1a211b');
  const wallLab = makeTwoToneWall('#7c8582', '#263338', '#151d21');

  // Washroom tiled wall
  const wallWashroom = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#737c7d';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(20, 26, 28, 0.6)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(35, 50, 58, 0.4)';
    ctx.fillRect(0, 256, 512, 256);
    addGrime(ctx, 512, 512, 120, 0.16);
    return track(finalizeTex(c, maxAniso, 3, 1));
  })();

  // Terrazzo / mosaic Indian school corridor floor
  const floorTerrazzo = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#47453f';
    ctx.fillRect(0, 0, 512, 512);
    // Tile grid
    for (let ty = 0; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#4e4b44' : '#403d37';
        ctx.fillRect(tx * 128 + 2, ty * 128 + 2, 124, 124);
      }
    }
    // Stone chips
    const chipColors = ['#a8a190', '#48453e', '#d2c8b0', '#5a4d3f', '#8e8a7d'];
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = chipColors[i % chipColors.length];
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.fillRect(x, y, 2 + Math.random() * 4, 2 + Math.random() * 3);
    }
    addGrime(ctx, 512, 512, 60, 0.09);
    return track(finalizeTex(c, maxAniso, 10, 4));
  })();

  const floorClassroom = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#625f58';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(28, 26, 22, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    addGrime(ctx, 512, 512, 90, 0.09);
    return track(finalizeTex(c, maxAniso, 4, 4));
  })();

  const floorWashroom = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#5c727a' : '#7b8c91';
        ctx.fillRect(x * 32, y * 32, 31, 31);
      }
    }
    addGrime(ctx, 256, 256, 50, 0.12);
    return track(finalizeTex(c, maxAniso, 5, 5));
  })();

  const floorOutdoor = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#262b2d';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(90,100,110,0.22)' : 'rgba(10,12,14,0.3)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    return track(finalizeTex(c, maxAniso, 8, 8));
  })();

  const ceilingPlaster = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#8b887e';
    ctx.fillRect(0, 0, 512, 512);
    addGrime(ctx, 512, 512, 85, 0.12);
    return track(finalizeTex(c, maxAniso, 6, 4));
  })();

  const woodDesk = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#6f4e32';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = `rgba(38, 22, 10, ${0.08 + Math.random() * 0.14})`;
      ctx.fillRect(0, y, 256, 1 + Math.random() * 2);
    }
    // Scratches / student ink doodles
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.25)';
    for (let i = 0; i < 20; i++) {
      ctx.beginPath();
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.random() * 40 - 20, y + Math.random() * 8 - 4);
      ctx.stroke();
    }
    return track(finalizeTex(c, maxAniso));
  })();

  const woodDoor = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#533925';
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = '#2d1e12';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 24, 216, 200);
    ctx.strokeRect(20, 250, 216, 232);
    ctx.fillStyle = '#47301e';
    ctx.fillRect(32, 36, 192, 176);
    ctx.fillRect(32, 262, 192, 208);
    // Slight glass transom top bar
    ctx.fillStyle = '#223033';
    ctx.fillRect(42, 48, 172, 68);
    addGrime(ctx, 256, 512, 40, 0.12);
    return track(finalizeTex(c, maxAniso));
  })();

  const lockerSteel = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#4e595e';
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = '#2c3438';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 496);
    // Iconic Godrej almirah / locker vents
    ctx.fillStyle = '#1f2528';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(44, 62 + i * 16, 168, 7);
      ctx.fillRect(44, 340 + i * 16, 168, 7);
    }
    ctx.fillStyle = '#9aa3a8';
    ctx.fillRect(198, 236, 12, 42);
    addGrime(ctx, 256, 512, 45, 0.14);
    return track(finalizeTex(c, maxAniso));
  })();

  const ironGate = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 512);
    ctx.fillStyle = '#23282c';
    // Horizontal bars
    ctx.fillRect(0, 0, 512, 22);
    ctx.fillRect(0, 245, 512, 18);
    ctx.fillRect(0, 488, 512, 24);
    // Vertical collapsible pickets
    for (let x = 0; x < 512; x += 48) {
      ctx.fillStyle = '#293035';
      ctx.fillRect(x, 0, 14, 512);
      ctx.strokeStyle = '#1a1e21';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 7, 22);
      ctx.lineTo(x + 41, 245);
      ctx.lineTo(x + 7, 488);
      ctx.stroke();
    }
    return track(finalizeTex(c, maxAniso));
  })();

  // Chalkboard texture with Class 10 Maths
  const chalkboard = (() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#162922';
    ctx.fillRect(0, 0, 1024, 512);
    // Chalk dust smudges
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = 'rgba(220, 232, 225, 0.035)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * 1024, Math.random() * 512, 40 + Math.random() * 100, 18 + Math.random() * 40, Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(235, 240, 235, 0.85)';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText('CLASS X — MATHEMATICS', 60, 78);
    ctx.font = '32px monospace';
    ctx.fillText('aₙ = a + (n − 1)d', 60, 165);
    ctx.fillText('sin²θ + cos²θ = 1', 530, 165);
    ctx.fillText('D = b² − 4ac', 60, 245);
    ctx.fillText('Sₙ = (n/2)[2a + (n−1)d]', 530, 245);
    ctx.fillStyle = 'rgba(240, 200, 120, 0.9)';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('SUBMIT LAB MANUAL TODAY!', 180, 380);
    ctx.font = '26px sans-serif';
    ctx.fillStyle = 'rgba(220, 225, 220, 0.7)';
    ctx.fillText('NO EXCUSES.  — MATHS DEPT.', 300, 442);
    // Wooden border
    ctx.strokeStyle = '#4c321c';
    ctx.lineWidth = 24;
    ctx.strokeRect(0, 0, 1024, 512);
    return track(finalizeTex(c, maxAniso));
  })();

  const chalkboardExam = (() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#12221c';
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(220, 232, 225, 0.03)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * 1024, Math.random() * 512, 60, 25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#4a311c';
    ctx.lineWidth = 22;
    ctx.strokeRect(0, 0, 1024, 512);
    return track(finalizeTex(c, maxAniso));
  })();

  const noticeBoard = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#6f5133';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#382516';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, 512, 256);
    // Pinned circular sheets
    const sheets = [
      { x: 34, y: 32, w: 120, h: 155, bg: '#dfd8c3', title: 'NOTICE', l1: 'Class X Maths', l2: 'Lab Manual', l3: 'DUE NOW!' },
      { x: 185, y: 28, w: 135, h: 175, bg: '#d2d8d0', title: 'TIMETABLE', l1: '1. Maths', l2: '2. Science', l3: '3. Maths' },
      { x: 350, y: 40, w: 128, h: 150, bg: '#e3d9c5', title: 'CIRCULAR', l1: 'Late students', l2: 'report to', l3: 'Staff Room' },
    ];
    for (const s of sheets) {
      ctx.fillStyle = s.bg;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = '#a03030';
      ctx.beginPath();
      ctx.arc(s.x + s.w / 2, s.y + 8, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#242424';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(s.title, s.x + 12, s.y + 34);
      ctx.font = '12px sans-serif';
      ctx.fillText(s.l1, s.x + 12, s.y + 66);
      ctx.fillText(s.l2, s.x + 12, s.y + 90);
      ctx.fillText(s.l3, s.x + 12, s.y + 114);
    }
    return track(finalizeTex(c, maxAniso));
  })();

  const makePoster = (title: string, lines: string[], bg: string, fg: string): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d')!;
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
    lines.forEach((l, i) => ctx.fillText(l, 128, 126 + i * 38));
    addGrime(ctx, 256, 384, 30, 0.08);
    return track(finalizeTex(c, maxAniso));
  };

  const posterPeriodic = makePoster(
    'PERIODIC TABLE',
    ['H   He', 'Li Be B C N O', 'Na Mg Al Si P', 'K  Ca  Fe  Cu', 'Isopropyl: C₃H₈O'],
    '#cfd4c9',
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

  // Contact shadow disc
  const shadowDisc = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(0,0,0,0.75)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return track(finalizeTex(c, maxAniso));
  })();

  const makeSignTexture = (label: string, sub?: string): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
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
    shadowDisc,
    makeSignTexture,
    dispose: () => {
      disposables.forEach((t) => t.dispose());
    },
  };
}
