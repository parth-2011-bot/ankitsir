import React, { useEffect, useMemo, useState } from 'react';
import { X, Check, AlertTriangle } from 'lucide-react';
import { Difficulty, NoteData } from '../game/types';

// ---------------------------------------------------
// 1. INTRODUCTORY INTERNAL MONOLOGUE POPUP
// ---------------------------------------------------
interface IntroPopupProps {
  onBegin: () => void;
  mode?: 'start' | 'guide';
}

export const IntroPopup: React.FC<IntroPopupProps> = ({ onBegin, mode = 'start' }) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#020303]/88 p-4 pointer-events-auto overflow-y-auto"
      onClick={mode === 'guide' ? onBegin : undefined}
    >
      <div
        className="relative w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto border border-[#dcd5c5]/20 bg-[#090a0a] p-4 sm:p-6 md:p-7 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {mode === 'guide' && (
          <button
            onClick={onBegin}
            aria-label="Close escape guide"
            className="absolute top-3 right-3 sm:top-4 sm:right-4 p-1.5 text-[#8f897d] hover:text-[#dcd5c5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#8c1d18] mb-1">
          {mode === 'guide' ? 'Escape Notebook · Delhi Public School' : 'Delhi Public School · 11:20 PM'}
        </p>
        <h2 className="font-display text-xl sm:text-2xl md:text-3xl text-[#dcd5c5]">
          {mode === 'guide' ? 'How To Escape' : 'You are locked inside.'}
        </h2>
        <p className="mt-1.5 text-[11px] sm:text-xs md:text-sm text-[#9e988b] leading-relaxed">
          {mode === 'guide'
            ? 'Two ways out of the building. Game is paused while reading.'
            : 'Your teacher is patrolling the building from the upper floors. There are two ways out:'}
        </p>

        <div className="mt-3 sm:mt-4 grid grid-cols-1 [@media(min-width:640px)]:grid-cols-2 gap-2.5 sm:gap-3 text-[11px] sm:text-xs">
          <div className="border-l-2 border-[#8c1d18] bg-[#0e1010] px-3 sm:px-4 py-2.5">
            <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] font-semibold text-[#dcd5c5]">
              Route 1 · Main Gate
            </p>
            <ul className="mt-1 space-y-1 text-[#a8a193] leading-snug">
              <li>1. Find the <span className="text-[#dcd5c5]">Crowbar</span> in the <span className="text-[#dcd5c5]">Storage Room (GF)</span> and open the <span className="text-[#dcd5c5]">Electrical Panel</span> beside the gate.</li>
              <li>2. Unlock all 3 padlocks with keys from <span className="text-[#dcd5c5]">Library (1F)</span>, <span className="text-[#dcd5c5]">Computer Lab (2F)</span>, and <span className="text-[#dcd5c5]">Principal&apos;s Office (GF)</span> — key is in <span className="text-[#dcd5c5]">Staff Room (1F)</span>.</li>
            </ul>
          </div>

          <div className="border-l-2 border-[#dcd5c5]/45 bg-[#0e1010] px-3 sm:px-4 py-2.5">
            <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] font-semibold text-[#dcd5c5]">
              Route 2 · Fake Lab Manual
            </p>
            <ul className="mt-1 space-y-1 text-[#a8a193] leading-snug">
              <li>1. Use the <span className="text-[#dcd5c5]">Crowbar</span> to open the <span className="text-[#dcd5c5]">Archive (2F)</span> and take another student&apos;s Lab Manual.</li>
              <li>2. Collect <span className="text-[#dcd5c5]">Isopropyl Alcohol</span> (<span className="text-[#dcd5c5]">Science Lab, 1F</span>) and <span className="text-[#dcd5c5]">Blue Pen</span> (<span className="text-[#dcd5c5]">Maths Dept, 1F</span>). Open your Bag (or <span className="text-[#dcd5c5]">M</span>) to forge it, then hand it to him.</li>
            </ul>
          </div>
        </div>

        <p className="mt-3 text-[10px] sm:text-[11px] text-[#7f796d] leading-relaxed">
          <span className="text-[#b5afa2]">Survive:</span> Press <span className="text-[#dcd5c5]">C</span> to crouch quietly, avoid buckets and creaky boards, and press <span className="text-[#dcd5c5]">E</span> to hide in cupboards, lockers, or under desks. Tap the notebook icon at the top anytime (or press <span className="text-[#dcd5c5]">N</span>). Higher difficulties make both escape puzzles harder.
        </p>

        <button
          onClick={onBegin}
          className="mt-4 w-full py-2.5 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.16em] transition-colors cursor-pointer"
        >
          {mode === 'guide' ? 'Close Notebook' : 'Begin'}
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------
// 2. SCALED ELECTRICAL SECURITY PANEL PUZZLE (Route A)
// ---------------------------------------------------
interface ElectricalPuzzleProps {
  difficulty: Difficulty;
  onSolve: () => void;
  onClose: () => void;
  onNoisePenalty?: () => void;
}

const DIAL_CONFIG: Record<
  Difficulty,
  {
    labels: string[];
    target: number[];
    start: number[];
    stage2Seq: number[];
    timeLimit: number | null;
    coupled: boolean;
  }
> = {
  easy: {
    labels: ['Alpha', 'Beta', 'Gamma', 'Delta'],
    target: [1, 3, 2, 0],
    start: [0, 1, 0, 2],
    stage2Seq: [],
    timeLimit: null,
    coupled: false,
  },
  normal: {
    labels: ['Alpha', 'Beta', 'Gamma', 'Delta'],
    target: [2, 0, 3, 1],
    start: [0, 2, 1, 3],
    stage2Seq: [2, 0, 3], // 3-breaker override sequence
    timeLimit: 50,
    coupled: false,
  },
  hard: {
    labels: ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'],
    target: [3, 1, 0, 2, 1],
    start: [0, 3, 2, 0, 3],
    stage2Seq: [3, 1, 4, 0],
    timeLimit: 40,
    coupled: true,
  },
  nightmare: {
    labels: ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'],
    target: [2, 3, 1, 0, 3],
    start: [0, 1, 3, 2, 0],
    stage2Seq: [4, 2, 0, 3, 1],
    timeLimit: 32,
    coupled: true,
  },
};

export const ElectricalPuzzle: React.FC<ElectricalPuzzleProps> = ({
  difficulty,
  onSolve,
  onClose,
  onNoisePenalty,
}) => {
  const cfg = DIAL_CONFIG[difficulty];
  const [rotations, setRotations] = useState<number[]>(() => [...cfg.start]);
  const [stage, setStage] = useState<1 | 2>(1);
  const [breakerStep, setBreakerStep] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(cfg.timeLimit);
  const [alarmMsg, setAlarmMsg] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);

  // Reset cleanly if difficulty changes
  useEffect(() => {
    setRotations([...cfg.start]);
    setStage(1);
    setBreakerStep(0);
    setTimeLeft(cfg.timeLimit);
    setAlarmMsg(null);
    setSolved(false);
  }, [difficulty, cfg]);

  // Countdown tension timer for Normal / Hard / Nightmare
  useEffect(() => {
    if (solved || cfg.timeLimit === null) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          onNoisePenalty?.();
          setAlarmMsg('Surge! He heard the panel reset.');
          setRotations([...cfg.start]);
          setStage(1);
          setBreakerStep(0);
          return cfg.timeLimit;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [solved, cfg, onNoisePenalty]);

  const rotateDial = (idx: number) => {
    if (solved || stage !== 1) return;
    setAlarmMsg(null);
    const next = [...rotations];
    next[idx] = (next[idx] + 1) % 4;
    // Hard / Nightmare: turning Alpha or Delta also shifts its coupled pair by +1 on alternating turns
    if (cfg.coupled && idx === 0) {
      next[2] = (next[2] + 1) % 4;
    } else if (cfg.coupled && idx === 4) {
      next[1] = (next[1] + 1) % 4;
    }
    setRotations(next);

    if (next.every((val, i) => val === cfg.target[i])) {
      if (cfg.stage2Seq.length === 0) {
        setSolved(true);
        window.setTimeout(onSolve, 600);
      } else {
        setStage(2);
        setBreakerStep(0);
      }
    }
  };

  const pressBreaker = (idx: number) => {
    if (solved || stage !== 2) return;
    if (cfg.stage2Seq[breakerStep] === idx) {
      const nextStep = breakerStep + 1;
      setBreakerStep(nextStep);
      setAlarmMsg(null);
      if (nextStep >= cfg.stage2Seq.length) {
        setSolved(true);
        window.setTimeout(onSolve, 600);
      }
    } else {
      onNoisePenalty?.();
      setBreakerStep(0);
      setAlarmMsg('Wrong breaker — spark! Sequence reset.');
    }
  };

  const deg = (v: number) => v * 90;
  const alignedCount = rotations.filter((v, i) => v === cfg.target[i]).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#020303]/92 p-3 sm:p-4 overflow-y-auto pointer-events-auto">
      <div className="w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto border border-[#dcd5c5]/20 bg-[#0b0d0d] p-4 sm:p-6 my-auto">
        <div className="flex items-center justify-between border-b border-[#dcd5c5]/10 pb-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#8c1d18]">
              {difficulty} · {cfg.stage2Seq.length > 0 ? `Stage ${stage} of 2` : 'Relay Override'}
            </p>
            <h2 className="font-display text-2xl text-[#dcd5c5]">Gate Relay Panel</h2>
            <p className="text-xs text-[#7a7468] mt-0.5">
              {stage === 1
                ? cfg.coupled
                  ? 'Align all 5 relays. Alpha shifts Gamma; Epsilon shifts Beta.'
                  : `Align all ${cfg.labels.length} relays.`
                : `Trip breakers in exact order: ${cfg.stage2Seq.map((i) => cfg.labels[i]).join(' → ')}`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {timeLeft !== null && !solved && (
              <span
                className={`font-mono-tab text-sm font-semibold ${
                  timeLeft <= 10 ? 'text-[#e04f48]' : 'text-[#dcd5c5]'
                }`}
              >
                {timeLeft}s
              </span>
            )}
            <button onClick={onClose} className="p-1 text-[#8f897d] hover:text-[#dcd5c5] cursor-pointer" aria-label="Close panel">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {alarmMsg && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-[#2a0c0b] border border-[#8c1d18] text-xs text-[#f0c7c4]">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{alarmMsg}</span>
          </div>
        )}

        {stage === 1 ? (
          <div className={`mt-5 grid gap-3 ${cfg.labels.length === 5 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
            {rotations.map((val, i) => {
              const aligned = val === cfg.target[i];
              return (
                <button
                  key={cfg.labels[i]}
                  onClick={() => rotateDial(i)}
                  className={`flex flex-col items-center p-3.5 border transition-colors cursor-pointer ${
                    aligned
                      ? 'bg-[#121f17] border-[#3d8254]'
                      : 'bg-[#080909] border-[#dcd5c5]/15 hover:border-[#8c1d18]'
                  }`}
                >
                  <div className="w-14 h-14 rounded-full border-2 border-[#dcd5c5]/20 flex items-center justify-center relative">
                    <div
                      className="w-9 h-1.5 transition-transform duration-150"
                      style={{
                        transform: `rotate(${deg(val)}deg)`,
                        backgroundColor: aligned ? '#4a9e66' : '#8c1d18',
                      }}
                    />
                    <div className="absolute -top-1.5 w-2 h-2 bg-[#dcd5c5]/45" />
                  </div>
                  <span className="mt-2.5 text-xs font-medium text-[#dcd5c5]">
                    {cfg.labels[i]}
                    {cfg.coupled && i === 0 && <span className="text-[10px] text-[#9e7d7a]"> → G</span>}
                    {cfg.coupled && i === 4 && <span className="text-[10px] text-[#9e7d7a]"> → B</span>}
                  </span>
                  <span className="text-[11px] font-mono-tab text-[#7a7468]">
                    {aligned ? 'Aligned' : `${val + 1} / 4`}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-5">
            <div className="mb-3 px-3 py-2 bg-[#0f1311] border border-[#dcd5c5]/15 flex items-center justify-between text-xs">
              <span className="text-[#9e988b]">Sequence Progress</span>
              <span className="font-mono-tab text-[#dcd5c5]">
                {breakerStep} / {cfg.stage2Seq.length}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {cfg.labels.map((label, i) => {
                const doneIdx = cfg.stage2Seq.indexOf(i);
                const tripped = doneIdx !== -1 && doneIdx < breakerStep;
                return (
                  <button
                    key={label}
                    onClick={() => pressBreaker(i)}
                    disabled={tripped}
                    className={`py-4 px-3 border text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                      tripped
                        ? 'bg-[#121f17] border-[#3d8254] text-[#7ed19a] cursor-default'
                        : 'bg-[#090a0a] border-[#dcd5c5]/20 hover:border-[#8c1d18] text-[#dcd5c5]'
                    }`}
                  >
                    <div>{label}</div>
                    <div className="mt-1 text-[10px] font-mono-tab text-[#7a7468]">
                      {tripped ? 'OFF' : 'ARMED'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between text-xs border-t border-[#dcd5c5]/10 pt-3">
          <span className={solved ? 'text-[#52ad70] font-medium' : 'text-[#7a7468]'}>
            {solved
              ? 'Power cut.'
              : stage === 1
              ? `${alignedCount} / ${cfg.labels.length} aligned`
              : `${breakerStep} / ${cfg.stage2Seq.length} tripped`}
          </span>
          <button onClick={onClose} className="text-[#9e988b] hover:text-[#dcd5c5] cursor-pointer">
            Back
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------
// 3. SCALED FAKE LAB MANUAL FORGERY PUZZLE (Route B)
// ---------------------------------------------------
interface ManualPuzzleProps {
  difficulty: Difficulty;
  initialName: string;
  onComplete: (name: string) => void;
  onClose: () => void;
  onNoisePenalty?: () => void;
}

const MANUAL_DIFF: Record<
  Difficulty,
  {
    peelTaps: number;
    scrubs: number;
    blots: number;
    needRoll: boolean;
    needSectionAndCount: boolean;
    timeLimit: number | null;
  }
> = {
  easy: {
    peelTaps: 0,
    scrubs: 4,
    blots: 0,
    needRoll: false,
    needSectionAndCount: false,
    timeLimit: null,
  },
  normal: {
    peelTaps: 0,
    scrubs: 5,
    blots: 2,
    needRoll: true,
    needSectionAndCount: false,
    timeLimit: 60,
  },
  hard: {
    peelTaps: 2,
    scrubs: 6,
    blots: 3,
    needRoll: true,
    needSectionAndCount: true,
    timeLimit: 48,
  },
  nightmare: {
    peelTaps: 3,
    scrubs: 7,
    blots: 3,
    needRoll: true,
    needSectionAndCount: true,
    timeLimit: 36,
  },
};

export const ManualPuzzle: React.FC<ManualPuzzleProps> = ({
  difficulty,
  initialName,
  onComplete,
  onClose,
  onNoisePenalty,
}) => {
  const cfg = MANUAL_DIFF[difficulty];
  const expectedIndexCount = useMemo(() => 12 + (difficulty === 'nightmare' ? 5 : 3), [difficulty]);

  const [peels, setPeels] = useState(0);
  const [scrubs, setScrubs] = useState(0);
  const [blots, setBlots] = useState(0);
  const [nameInput, setNameInput] = useState(initialName.startsWith('You') ? '' : initialName);
  const [rollInput, setRollInput] = useState('');
  const [sectionInput, setSectionInput] = useState('');
  const [countInput, setCountInput] = useState('');
  const [timeLeft, setTimeLeft] = useState<number | null>(cfg.timeLimit);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setPeels(0);
    setScrubs(0);
    setBlots(0);
    setErrorMsg(null);
    setTimeLeft(cfg.timeLimit);
    setFinished(false);
  }, [difficulty, cfg.timeLimit]);

  useEffect(() => {
    if (finished || cfg.timeLimit === null) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          onNoisePenalty?.();
          setErrorMsg('Too loud! Pages rustled — hurry.');
          return cfg.timeLimit;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished, cfg.timeLimit, onNoisePenalty]);

  const tapeDone = peels >= cfg.peelTaps;
  const scrubDone = scrubs >= cfg.scrubs;
  const blotDone = blots >= cfg.blots;
  const oldOpacity = Math.max(0, 1 - scrubs / Math.max(1, cfg.scrubs));

  const handleFinish = () => {
    const cleanName = nameInput.trim();
    if (cfg.needRoll) {
      if (!cleanName) {
        setErrorMsg('Write your full student name.');
        return;
      }
      const r = Number(rollInput.trim());
      if (!Number.isInteger(r) || r < 1 || r > 60) {
        setErrorMsg('Roll No. must be between 1 and 60.');
        return;
      }
    }
    if (cfg.needSectionAndCount) {
      const sec = sectionInput.trim().toUpperCase().replace(/\s+/g, '');
      if (sec !== 'X-A' && sec !== 'XA' && sec !== '10-A' && sec !== '10A') {
        setErrorMsg('Section must match your class: X-A.');
        return;
      }
      if (Number(countInput.trim()) !== expectedIndexCount) {
        setErrorMsg(`Match the spine stamp: ${expectedIndexCount} experiments.`);
        return;
      }
    }
    setErrorMsg(null);
    setFinished(true);
    window.setTimeout(() => onComplete(cleanName || 'Student (Class X-A)'), 600);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040607]/90 p-3 sm:p-4 overflow-y-auto pointer-events-auto">
      <div className="w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto border border-[#4a4235] bg-[#131210] p-4 sm:p-6 my-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#8c1d18]">
              {difficulty} · {cfg.needSectionAndCount ? 'Full Forgery Check' : cfg.needRoll ? 'Extended Verification' : 'Cover Label'}
            </p>
            <h2 className="font-display text-2xl text-[#efe9dc]">Lab Manual Cover</h2>
            <p className="text-xs text-[#9e9686] mt-0.5">
              {!tapeDone
                ? 'Peel the old cello tape slowly so the cover doesn’t tear.'
                : !scrubDone
                ? 'Dissolve the old ink with isopropyl alcohol.'
                : !blotDone
                ? 'Blot the wet cover dry before writing.'
                : cfg.needSectionAndCount
                ? `Fill cover details matching spine stamp: ${expectedIndexCount} experiments.`
                : cfg.needRoll
                ? 'Write your name and a valid Roll No. (1–60).'
                : 'Write your own name in blue gel pen.'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {timeLeft !== null && !finished && (
              <span
                className={`font-mono-tab text-sm font-semibold ${
                  timeLeft <= 10 ? 'text-[#e04f48]' : 'text-[#efe9dc]'
                }`}
              >
                {timeLeft}s
              </span>
            )}
            <button onClick={onClose} className="p-1 text-[#a8a090] hover:text-white cursor-pointer" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Visual Notebook Cover */}
        <div className="mt-5 mx-auto max-w-sm rounded-sm border-2 border-[#3b2c1a] bg-[#6e4e2d] p-5 shadow-inner relative">
          <div className="text-center border-b border-[#f0e5c8]/30 pb-2">
            <p className="font-display text-lg text-[#f2e8cf] tracking-wide">MATHEMATICS</p>
            <p className="text-[11px] text-[#e3d2ae]">PRACTICAL LAB MANUAL · CLASS X</p>
            {cfg.needSectionAndCount && (
              <p className="mt-1 text-[10px] font-mono-tab text-[#f3d9a4]">
                SPINE STAMP: {expectedIndexCount} EXP · CLASS X-A
              </p>
            )}
          </div>

          <div className="mt-4 bg-[#ebe4d1] text-[#1c2228] p-4 rounded-xs border border-[#9e9581] min-h-[118px] flex flex-col justify-center">
            <span className="text-[10px] text-[#5e574a]">Student Label</span>
            {!tapeDone ? (
              <div className="mt-2 py-2 px-3 bg-[#e2d4ad]/90 border border-dashed border-[#8a764a] text-center font-hand text-xl text-[#4a3e28]">
                [ Old Tape Sealed · {peels}/{cfg.peelTaps} ]
              </div>
            ) : !scrubDone ? (
              <div className="mt-1 flex items-center justify-between gap-2">
                <span
                  className="font-hand text-2xl text-[#2b3440] transition-opacity duration-200"
                  style={{ opacity: oldOpacity }}
                >
                  Aarav Sharma — X-B
                </span>
              </div>
            ) : !blotDone ? (
              <div className="mt-2 py-2 px-3 bg-[#cfdbe3] border border-[#7c92a1] text-center text-xs text-[#2a404f]">
                Alcohol wet — blot dry ({blots}/{cfg.blots})
              </div>
            ) : (
              <div className="mt-1 space-y-2">
                <input
                  type="text"
                  maxLength={24}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Type your name here..."
                  className="w-full bg-transparent border-b border-[#254d80] font-hand text-2xl text-[#1c4070] focus:outline-none placeholder:text-[#7f786a]"
                  autoFocus
                />
                {cfg.needRoll && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={rollInput}
                      onChange={(e) => setRollInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="Roll No (1-60)"
                      className="bg-transparent border-b border-[#254d80]/70 font-mono-tab text-xs text-[#1c4070] focus:outline-none placeholder:text-[#7f786a]"
                    />
                    {cfg.needSectionAndCount && (
                      <input
                        type="text"
                        maxLength={5}
                        value={sectionInput}
                        onChange={(e) => setSectionInput(e.target.value)}
                        placeholder="Sec (X-A)"
                        className="bg-transparent border-b border-[#254d80]/70 font-mono-tab text-xs text-[#1c4070] focus:outline-none placeholder:text-[#7f786a]"
                      />
                    )}
                  </div>
                )}
                {cfg.needSectionAndCount && (
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    value={countInput}
                    onChange={(e) => setCountInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="Experiment count"
                    className="w-full bg-transparent border-b border-[#254d80]/70 font-mono-tab text-xs text-[#1c4070] focus:outline-none placeholder:text-[#7f786a]"
                  />
                )}
              </div>
            )}
            <div className="mt-2.5 flex items-center justify-between text-[10px] text-[#6d6658]">
              <span>Class X · Sec A</span>
              <span>Session 2026–27</span>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-[#2a0c0b] border border-[#8c1d18] text-xs text-[#f0c7c4]">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Action Controls */}
        <div className="mt-4 flex flex-col gap-2">
          {!tapeDone ? (
            <button
              onClick={() => setPeels((p) => Math.min(cfg.peelTaps, p + 1))}
              className="w-full py-2.5 bg-[#54412c] hover:bg-[#695138] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.12em] cursor-pointer"
            >
              Peel Tape ({peels}/{cfg.peelTaps})
            </button>
          ) : !scrubDone ? (
            <button
              onClick={() => setScrubs((s) => Math.min(cfg.scrubs, s + 1))}
              className="w-full py-2.5 bg-[#2d4a57] hover:bg-[#385c6b] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.12em] cursor-pointer"
            >
              Scrub Ink ({scrubs}/{cfg.scrubs})
            </button>
          ) : !blotDone ? (
            <button
              onClick={() => setBlots((b) => Math.min(cfg.blots, b + 1))}
              className="w-full py-2.5 bg-[#364d4b] hover:bg-[#42605d] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.12em] cursor-pointer"
            >
              Blot Cover Dry ({blots}/{cfg.blots})
            </button>
          ) : (
            <button
              onClick={handleFinish}
              disabled={finished}
              className="w-full py-2.5 flex items-center justify-center gap-2 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.12em] cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{finished ? 'Done.' : 'Sign & Take'}</span>
            </button>
          )}
          <button onClick={onClose} className="w-full py-2 text-xs text-[#7a7468] hover:text-[#dcd5c5] cursor-pointer">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------
// 4. CLUE NOTE READER
// ---------------------------------------------------
interface NoteReaderProps {
  note: NoteData;
  onClose: () => void;
}

export const NoteReader: React.FC<NoteReaderProps> = ({ note, onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040607]/80 p-3 sm:p-4 overflow-y-auto pointer-events-auto">
      <div className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto exam-paper p-5 sm:p-7 shadow-2xl border border-[#bfb49d] my-auto">
        <p className="text-[11px] font-mono-tab text-[#635a4b] mb-1">{note.location}</p>
        <h3 className="font-display text-2xl text-[#1b2024] border-b border-[#1b2024]/20 pb-2">
          {note.title}
        </h3>
        <p className="mt-4 text-sm leading-relaxed text-[#24292e] whitespace-pre-line font-hand text-xl">
          {note.body}
        </p>
        <button
          onClick={onClose}
          className="mt-6 w-full py-2 bg-[#1c2329] hover:bg-[#2a343c] text-[#ece5d5] text-xs font-medium rounded-sm cursor-pointer"
        >
          Put Back (Esc)
        </button>
      </div>
    </div>
  );
};
