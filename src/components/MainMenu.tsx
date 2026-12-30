import React, { useState } from 'react';
import { Volume2, Play, RotateCcw, BookOpen, Settings, Pause, Home } from 'lucide-react';
import { Difficulty, DIFFICULTY_CONFIG } from '../game/types';

interface MainMenuProps {
  hasSave: boolean;
  difficulty: Difficulty;
  onChangeDifficulty: (d: Difficulty) => void;
  onStart: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  hasSave,
  difficulty,
  onChangeDifficulty,
  onStart,
  onContinue,
  onOpenSettings,
}) => {
  const [showCredits, setShowCredits] = useState(false);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-14 pointer-events-auto">
      {/* Dark left-to-right scrim keeping the corridor silhouette faintly visible on the right */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(96deg, rgba(2,3,3,0.96) 0%, rgba(3,4,4,0.82) 42%, rgba(2,3,3,0.34) 100%)',
        }}
      />

      <div className="relative z-10 flex items-center gap-3 text-[11px] uppercase tracking-[0.22em] text-[#7a7468]">
        <span>Delhi Public School</span>
        <span aria-hidden="true">·</span>
        <span>11:20 PM</span>
      </div>

      <div className="relative z-10 max-w-xl my-auto">
        <h1 className="font-display text-5xl md:text-7xl font-semibold tracking-tight leading-[0.98] text-[#dcd5c5] text-balance">
          The Missing
          <br />
          Lab Manual
        </h1>
        <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#8f897d]">
          He locked the doors. He hears everything.
        </p>

        <div className="mt-7 w-64">
          <div className="grid grid-cols-3 gap-1 bg-[#080909]/90 p-1 border border-[#dcd5c5]/15">
            {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
              <button
                key={d}
                onClick={() => onChangeDifficulty(d)}
                className={`py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                  difficulty === d
                    ? 'bg-[#8c1d18] text-[#ebe5d7]'
                    : 'text-[#8f897d] hover:text-[#dcd5c5]'
                }`}
              >
                {DIFFICULTY_CONFIG[d].label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-[#7f7a6d]">
            {DIFFICULTY_CONFIG[difficulty].tagline}
          </p>
        </div>

        <div className="mt-4 flex flex-col items-start gap-2 w-64">
          <button
            onClick={onStart}
            className="w-full flex items-center justify-between px-5 py-3 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-sm tracking-[0.12em] uppercase border border-[#b03832]/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Play</span>
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>

          {hasSave && (
            <button
              onClick={onContinue}
              className="w-full flex items-center justify-between px-5 py-2.5 bg-[#0c0d0d] hover:bg-[#171919] border border-[#dcd5c5]/20 text-[#dcd5c5] font-medium text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Continue</span>
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={onOpenSettings}
            className="w-full flex items-center justify-between px-5 py-2.5 bg-transparent hover:bg-white/5 border border-[#dcd5c5]/12 text-[#b0a99b] font-medium text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Settings</span>
            <Settings className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setShowCredits((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-2.5 bg-transparent hover:bg-white/5 border border-[#dcd5c5]/12 text-[#b0a99b] font-medium text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Credits</span>
            <BookOpen className="w-3.5 h-3.5" />
          </button>
        </div>

        {showCredits && (
          <div className="mt-5 max-w-md border border-[#dcd5c5]/15 bg-[#080909]/95 p-4 text-xs leading-relaxed text-[#9e988b]">
            <p className="font-semibold text-[#dcd5c5]">The Missing Lab Manual</p>
            <p className="mt-1.5 text-[#c7c0b0]">
              Trauma from ankit sir and my gandmastri
            </p>
          </div>
        )}
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] uppercase tracking-[0.1em] text-[#706b60]">
        <span>WASD</span>
        <span aria-hidden="true">·</span>
        <span>Mouse</span>
        <span aria-hidden="true">·</span>
        <span>E Use</span>
        <span aria-hidden="true">·</span>
        <span>C Crouch</span>
        <span aria-hidden="true">·</span>
        <span>Shift Run</span>
        <span aria-hidden="true">·</span>
        <span>N Guide</span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1.5 text-[#9c9588]">
          <Volume2 className="w-3.5 h-3.5" />
          Headphones
        </span>
      </div>
    </div>
  );
};

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#020303]/90 pointer-events-auto">
      <div className="w-full max-w-sm border border-[#dcd5c5]/15 bg-[#090a0a] p-7">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#7a7468] mb-1">
          <Pause className="w-3 h-3" />
          <span>Paused</span>
        </div>
        <h2 className="font-display text-3xl text-[#dcd5c5]">Don’t Breathe</h2>
        <div className="mt-6 flex flex-col gap-2">
          <button
            onClick={onResume}
            className="w-full py-2.5 px-4 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer"
          >
            Resume
          </button>
          <button
            onClick={onRestart}
            className="w-full py-2.5 px-4 bg-[#121414] hover:bg-[#1b1e1e] border border-[#dcd5c5]/12 text-[#dcd5c5] text-xs uppercase tracking-[0.12em] transition-colors cursor-pointer"
          >
            Restart
          </button>
          <button
            onClick={onOpenSettings}
            className="w-full py-2.5 px-4 bg-[#121414] hover:bg-[#1b1e1e] border border-[#dcd5c5]/12 text-[#dcd5c5] text-xs uppercase tracking-[0.12em] transition-colors cursor-pointer"
          >
            Settings
          </button>
          <button
            onClick={onMainMenu}
            className="w-full py-2.5 px-4 flex items-center justify-center gap-2 bg-transparent hover:bg-white/5 border border-[#dcd5c5]/15 text-[#9c9588] text-xs uppercase tracking-[0.12em] transition-colors cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
