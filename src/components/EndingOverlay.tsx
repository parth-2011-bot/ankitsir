import React, { useEffect, useState } from 'react';
import { FailureEndingId, GamePhase } from '../game/types';

interface EndingOverlayProps {
  phase: GamePhase.ENDING_GATE | GamePhase.ENDING_SUBMITTED | GamePhase.ENDING_FAILURE;
  failureId: FailureEndingId | null;
  elapsedSeconds: number;
  captureCount: number;
  maxCaptures: number;
  studentName: string;
  onRestart: () => void;
  onMainMenu: () => void;
}

const FAILURE_COPY: Record<
  FailureEndingId,
  {
    title: string;
    subtitle: string;
    detail: string;
    shots: [string, string, string];
    kind: 'hallway' | 'notebook' | 'phone' | 'classroom' | 'newspaper';
  }
> = {
  [FailureEndingId.THE_HALLWAY]: {
    title: 'THE HALLWAY',
    subtitle: 'You should have studied.',
    detail: 'The corridor stretches endlessly in the dark. The tube lights snapped off behind you one by one.',
    shots: [
      'You bolt down the ground-floor corridor.',
      'The tube lights burst dark behind your heels—he is gaining fast.',
      'Too late.',
    ],
    kind: 'hallway',
  },
  [FailureEndingId.THE_NOTEBOOK]: {
    title: 'THE NOTEBOOK',
    subtitle: 'Every page is filled in your own handwriting.',
    detail: 'You wake up at a desk with an open notebook in front of you. He stands silently behind your chair.',
    shots: [
      'Your eyes blink open over the wooden desk.',
      'A hundred lines written in blue ink. Every single one in your handwriting.',
      'He never left the room.',
    ],
    kind: 'notebook',
  },
  [FailureEndingId.THE_PHONE_CALL]: {
    title: 'THE PHONE CALL',
    subtitle: '"Hello? Yes, I am calling from Delhi Public School..."',
    detail: 'Inside the Principal’s Office, the landline hums softly in the dark. The receiver clicks down.',
    shots: [
      'The landline on the Principal’s desk starts blinking red.',
      'He steps into the doorway beneath the emergency lamp.',
      'The receiver clicks off the hook.',
    ],
    kind: 'phone',
  },
  [FailureEndingId.THE_CLASSROOM]: {
    title: 'THE CLASSROOM',
    subtitle: 'Every desk is full.',
    detail: 'Dozens of students in identical uniforms sit perfectly still facing the green chalkboard. Nobody blinks.',
    shots: [
      'Class X-A is silent. The green board glows cold under the fluorescent lamp.',
      'You turn toward the open doorway.',
      'He is already standing in it.',
    ],
    kind: 'classroom',
  },
  [FailureEndingId.THE_MISSING_STUDENT]: {
    title: 'THE MISSING STUDENT',
    subtitle: 'Police search closed school grounds after midnight.',
    detail: 'A Class X student never returned home after staying late for a Maths practical submission.',
    shots: [
      'You stumble backward up the west staircase toward the barred window.',
      'Down below, the school corridor lies completely empty.',
      'The stairwell bulb dies for the last time.',
    ],
    kind: 'newspaper',
  },
};

export const EndingOverlay: React.FC<EndingOverlayProps> = ({
  phase,
  failureId,
  elapsedSeconds,
  captureCount,
  maxCaptures,
  studentName,
  onRestart,
  onMainMenu,
}) => {
  // 0 = Shot 1 (0..2.1s), 1 = Shot 2 (2.1..4.2s), 2 = Shot 3 (4.2..6.2s), 3 = Final card
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
    const t1 = window.setTimeout(() => setStep(1), 2100);
    const t2 = window.setTimeout(() => setStep(2), 4200);
    const t3 = window.setTimeout(() => setStep(3), 6200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [phase, failureId]);

  const mins = Math.floor(elapsedSeconds / 60);
  const secs = Math.floor(elapsedSeconds % 60);
  const timeStr = `${mins}m ${secs.toString().padStart(2, '0')}s`;

  const renderLetterbox = (caption: string) => (
    <div className="fixed inset-0 z-40 pointer-events-auto">
      {/* Pure unobstructed 3D viewport between crisp top & bottom cinema bars! */}
      <div className="pointer-events-none fixed top-0 inset-x-0 h-10 sm:h-12 md:h-[11vh] bg-black" />
      <div className="pointer-events-none fixed bottom-0 inset-x-0 h-16 sm:h-20 md:h-[15vh] bg-black flex items-center justify-center pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)]">
        <p className="font-display italic text-sm sm:text-base md:text-2xl text-[#f2ebdc] text-center max-w-2xl leading-snug">
          {caption}
        </p>
      </div>
      <button
        onClick={() => setStep(3)}
        className="fixed top-[max(0.5rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-50 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-[#b8b0a0] hover:text-white border border-white/25 bg-black/70 cursor-pointer"
      >
        Skip
      </button>
    </div>
  );

  // ---- ENDING A: THE MAIN GATE ----
  if (phase === GamePhase.ENDING_GATE) {
    if (step < 3) {
      const lines = [
        'You burst through the open iron gate into the cold night air.',
        'You spin around—he steps calmly into the glowing doorway.',
        'The iron gates swing shut behind him.',
      ];
      return renderLetterbox(lines[step]);
    }
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#030405]/86 p-4 sm:p-8 overflow-y-auto pointer-events-auto">
        <div className="text-center max-w-lg my-auto">
          <h1 className="font-display text-4xl sm:text-5xl md:text-7xl tracking-wide text-[#efe9dc]">
            ESCAPED.
          </h1>
          <p className="mt-3 text-xs font-mono-tab text-[#9e9686]">
            Ending A · The Main Gate · {timeStr} · Captures: {captureCount}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              onClick={onRestart}
              className="px-6 py-2.5 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              Play Again
            </button>
            <button
              onClick={onMainMenu}
              className="px-6 py-2.5 border border-[#dcd5c5]/20 hover:bg-white/5 text-[#dcd5c5] text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---- ENDING B: SUBMITTED ----
  if (phase === GamePhase.ENDING_SUBMITTED) {
    if (step < 3) {
      const lines = [
        `You slide the manual labelled "${studentName}" across the desk.`,
        'He stares silently at your handwriting under the humming tube light.',
        '“Hmm. Finally.”',
      ];
      return renderLetterbox(lines[step]);
    }
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#040605]/86 p-4 sm:p-8 overflow-y-auto pointer-events-auto">
        <div className="text-center max-w-lg my-auto">
          <h1 className="font-display text-4xl md:text-6xl tracking-wide text-[#dcd5c5]">
            SUBMITTED.
          </h1>
          <p className="mt-3 text-xs font-mono-tab text-[#8c8577]">
            Ending B · Academic Survival · {timeStr} · Captures: {captureCount}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              onClick={onRestart}
              className="px-6 py-2.5 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              Play Again
            </button>
            <button
              onClick={onMainMenu}
              className="px-6 py-2.5 border border-[#dcd5c5]/20 hover:bg-white/5 text-[#dcd5c5] text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---- ALL 5 FAILURE ENDINGS WITH FULL 3-SHOT 3D CUTSCENES ----
  const cfg = FAILURE_COPY[failureId ?? FailureEndingId.THE_HALLWAY];

  if (step < 3) {
    return renderLetterbox(cfg.shots[step]);
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#060708]/90 p-4 sm:p-6 overflow-y-auto pointer-events-auto">
      <div className="flex flex-col [@media(max-height:500px)]:flex-row items-center justify-center gap-5 my-auto max-w-3xl">
        {cfg.kind === 'notebook' && (
          <div className="w-full max-w-xs sm:max-w-md exam-paper p-4 sm:p-6 shadow-2xl border border-[#aba18b]">
            <div className="space-y-1 font-hand text-base sm:text-xl text-[#1c3252] leading-tight">
              {Array.from({ length: 5 }).map((_, i) => (
                <p key={i}>I will make my Maths Lab Manual from next time.</p>
              ))}
            </div>
          </div>
        )}

        {cfg.kind === 'newspaper' && (
          <div className="w-full max-w-xs sm:max-w-md bg-[#cfc5ad] text-[#191815] p-4 sm:p-6 border-2 border-[#3c3830] shadow-2xl">
            <div className="border-b-2 border-[#191815] pb-1 flex justify-between text-[10px] font-mono-tab">
              <span>THE MORNING CHRONICLE</span>
              <span>CITY EDITION</span>
            </div>
            <h3 className="font-display text-lg sm:text-2xl font-bold leading-tight mt-2.5">
              STUDENT FAILS TO RETURN HOME
            </h3>
            <p className="text-[11px] sm:text-xs leading-relaxed mt-1.5 text-[#2d2b26]">
              {cfg.detail} Only an unmarked graph sheet was found on the last bench of Class X-A.
            </p>
          </div>
        )}

        {cfg.kind === 'phone' && (
          <div className="max-w-md text-left border-y border-white/15 py-4 px-4 space-y-1.5 font-mono-tab text-[11px] sm:text-xs text-[#c7bdb0]">
            <p>&ldquo;Yes, good evening... this is your ward’s Mathematics teacher.&rdquo;</p>
            <p>&ldquo;No, nothing is wrong—he simply chose not to submit the lab manual.&rdquo;</p>
            <p className="text-[#9e9484]">...click.</p>
          </div>
        )}

        {cfg.kind === 'classroom' && (
          <div className="grid grid-cols-5 gap-2.5 opacity-75 shrink-0">
            {Array.from({ length: 15 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#1f2426] border border-white/15" />
                <div className="w-6 h-4 sm:w-7 sm:h-5 bg-[#191d1f] border border-white/10" />
              </div>
            ))}
          </div>
        )}

        <div className="text-center max-w-md">
          <p className="text-xs font-mono-tab text-[#b85656] mb-1">
            {captureCount >= maxCaptures ? 'Final Capture' : 'Examination Failed'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl text-[#efe9dc] tracking-wide">
            {cfg.title}
          </h1>
          <p className="mt-2 font-display italic text-base sm:text-lg text-[#d9d0bd]">{cfg.subtitle}</p>
          {cfg.kind !== 'newspaper' && (
            <p className="mt-1.5 text-xs text-[#9e9686] leading-relaxed">{cfg.detail}</p>
          )}

          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              onClick={onRestart}
              className="px-6 py-2.5 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              Try Again
            </button>
            <button
              onClick={onMainMenu}
              className="px-6 py-2.5 border border-[#dcd5c5]/20 hover:bg-white/5 text-[#dcd5c5] text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
