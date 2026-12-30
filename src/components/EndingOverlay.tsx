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
  { title: string; subtitle: string; detail: string; kind: 'hallway' | 'notebook' | 'phone' | 'classroom' | 'newspaper' }
> = {
  [FailureEndingId.THE_HALLWAY]: {
    title: 'THE HALLWAY',
    subtitle: 'You should have studied.',
    detail: 'The corridor stretches endlessly in the moonlight. The footsteps stopped. You are not sure when the bell will ring again.',
    kind: 'hallway',
  },
  [FailureEndingId.THE_NOTEBOOK]: {
    title: 'THE NOTEBOOK',
    subtitle: 'Every page is filled in your own handwriting.',
    detail: 'You wake up at a desk with an open notebook in front of you. He stands silently behind your chair.',
    kind: 'notebook',
  },
  [FailureEndingId.THE_PHONE_CALL]: {
    title: 'THE PHONE CALL',
    subtitle: '"Hello? Yes, I am calling from Delhi Public School..."',
    detail: 'Inside the Principal’s Office, the landline hums softly in the dark. The receiver clicks down.',
    kind: 'phone',
  },
  [FailureEndingId.THE_CLASSROOM]: {
    title: 'THE CLASSROOM',
    subtitle: 'Every desk is full.',
    detail: 'Dozens of students in identical uniforms sit perfectly still facing the green chalkboard. Nobody blinks.',
    kind: 'classroom',
  },
  [FailureEndingId.THE_MISSING_STUDENT]: {
    title: 'THE MISSING STUDENT',
    subtitle: 'Police search closed school grounds after midnight.',
    detail: 'A Class X student never returned home after staying late for a Maths practical submission.',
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
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
    const t1 = window.setTimeout(() => setStep(1), 1600);
    const t2 = window.setTimeout(() => setStep(2), 3600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [phase, failureId]);

  const mins = Math.floor(elapsedSeconds / 60);
  const secs = Math.floor(elapsedSeconds % 60);
  const timeStr = `${mins}m ${secs.toString().padStart(2, '0')}s`;

  // ---- ENDING A: THE GATE ----
  if (phase === GamePhase.ENDING_GATE) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-end p-8 md:p-14 pointer-events-auto">
        <div
          className="pointer-events-none absolute inset-0 transition-colors duration-[1800ms]"
          style={{
            background:
              step >= 2
                ? 'rgba(3,4,5,0.96)'
                : 'linear-gradient(to top, rgba(3,4,5,0.88) 0%, rgba(3,4,5,0.2) 55%, rgba(3,4,5,0.5) 100%)',
          }}
        />
        <div className="relative z-10 text-center max-w-lg mb-8">
          {step === 0 && (
            <p className="font-display italic text-lg md:text-xl text-[#d9e0ea]">
              You run past the iron gate into the cold night air. When you look back, he is still standing in the entrance—watching silently.
            </p>
          )}
          {step === 1 && (
            <p className="font-display italic text-xl md:text-2xl text-[#e8d9b5]">
              He doesn’t chase. He simply closes the gate behind you.
            </p>
          )}
          {step >= 2 && (
            <>
              <h1 className="font-display text-5xl md:text-7xl tracking-wide text-[#efe9dc]">
                ESCAPED.
              </h1>
              <p className="mt-3 text-xs font-mono-tab text-[#9e9686]">
                Ending A · The Main Gate · {timeStr} · Captures: {captureCount}
              </p>
              <div className="mt-7 flex items-center justify-center gap-3">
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
            </>
          )}
        </div>
      </div>
    );
  }

  // ---- ENDING B: SUBMITTED ----
  if (phase === GamePhase.ENDING_SUBMITTED) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-end p-8 md:p-14 pointer-events-auto">
        <div
          className="pointer-events-none absolute inset-0 transition-colors duration-[1800ms]"
          style={{
            background:
              step >= 2
                ? 'rgba(4,6,5,0.95)'
                : 'linear-gradient(to top, rgba(4,6,5,0.9) 0%, rgba(4,6,5,0.18) 60%, rgba(4,6,5,0.5) 100%)',
          }}
        />
        <div className="relative z-10 text-center max-w-lg mb-8">
          {step === 0 && (
            <p className="font-display italic text-lg md:text-xl text-[#efe9dc]">
              He takes the manual from your hands. Turns to the cover labelled &ldquo;{studentName}&rdquo;. A long, unbearable silence.
            </p>
          )}
          {step === 1 && (
            <p className="font-display text-3xl md:text-4xl text-[#dcd5c5]">
              &ldquo;Hmm. Finally.&rdquo;
            </p>
          )}
          {step >= 2 && (
            <>
              <h1 className="font-display text-4xl md:text-6xl tracking-wide text-[#dcd5c5]">
                SUBMITTED.
              </h1>
              <p className="mt-3 text-xs font-mono-tab text-[#7a7468]">
                Ending B · Academic Survival · {timeStr} · Captures: {captureCount}
              </p>
              <div className="mt-7 flex items-center justify-center gap-3">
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
            </>
          )}
        </div>
      </div>
    );
  }

  // ---- RANDOMISED FAILURE ENDINGS (5 DISTINCT SEQUENCES) ----
  const cfg = FAILURE_COPY[failureId ?? FailureEndingId.THE_HALLWAY];

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#060708] p-6 pointer-events-auto">
      {cfg.kind === 'notebook' && (
        <div className="w-full max-w-md exam-paper p-6 mb-6 shadow-2xl border border-[#aba18b]">
          <div className="space-y-1.5 font-hand text-xl text-[#1c3252] leading-tight">
            {Array.from({ length: 6 }).map((_, i) => (
              <p key={i}>I will make my Maths Lab Manual from next time.</p>
            ))}
          </div>
        </div>
      )}

      {cfg.kind === 'newspaper' && (
        <div className="w-full max-w-md bg-[#cfc5ad] text-[#191815] p-6 mb-6 border-2 border-[#3c3830] shadow-2xl">
          <div className="border-b-2 border-[#191815] pb-1 flex justify-between text-[10px] font-mono-tab">
            <span>THE MORNING CHRONICLE</span>
            <span>CITY EDITION</span>
          </div>
          <h3 className="font-display text-2xl font-bold leading-tight mt-3">
            STUDENT FAILS TO RETURN HOME
          </h3>
          <p className="text-xs leading-relaxed mt-2 text-[#2d2b26]">
            {cfg.detail} Only an unmarked graph sheet was found on the last bench of Class X-A.
          </p>
        </div>
      )}

      {cfg.kind === 'phone' && (
        <div className="max-w-md text-left border-y border-white/15 py-5 px-4 mb-6 space-y-2 font-mono-tab text-xs text-[#c7bdb0]">
          <p>&ldquo;Yes, good evening... this is your ward’s Mathematics teacher.&rdquo;</p>
          <p>&ldquo;No, nothing is wrong—he simply chose not to submit the lab manual.&rdquo;</p>
          <p className="text-[#9e9484]">...click.</p>
        </div>
      )}

      {cfg.kind === 'classroom' && (
        <div className="grid grid-cols-5 gap-3 mb-7 opacity-70">
          {Array.from({ length: 15 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className="w-5 h-5 rounded-full bg-[#1f2426] border border-white/15" />
              <div className="w-7 h-5 bg-[#191d1f] border border-white/10" />
            </div>
          ))}
        </div>
      )}

      <div className="text-center max-w-md">
        <p className="text-xs font-mono-tab text-[#b85656] mb-1">
          {captureCount >= maxCaptures ? 'Final Capture' : 'Examination Failed'}
        </p>
        <h1 className="font-display text-4xl md:text-5xl text-[#efe9dc] tracking-wide">
          {cfg.title}
        </h1>
        <p className="mt-3 font-display italic text-lg text-[#d9d0bd]">{cfg.subtitle}</p>
        {cfg.kind !== 'newspaper' && (
          <p className="mt-2 text-xs text-[#9e9686] leading-relaxed">{cfg.detail}</p>
        )}

        <div className="mt-7 flex items-center justify-center gap-3">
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
  );
};
