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
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-14 pointer-events-auto">
      {/* Dark left-to-right scrim keeping the corridor silhouette faintly visible on the right */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(96deg, rgba(2,3,3,0.96) 0%, rgba(3,4,4,0.82) 45%, rgba(2,3,3,0.34) 100%)',
        }}
      />

      <div className="relative z-10 flex items-center gap-3 text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#7a7468] shrink-0">
        <span>Delhi Public School</span>
        <span aria-hidden="true">·</span>
        <span>11:20 PM</span>
      </div>

      {/* Responsive layout: single column on portrait/laptop, clean side-by-side on short phone landscape */}
      <div className="relative z-10 w-full max-w-4xl my-auto py-3 flex flex-col [@media(max-height:540px)]:flex-row [@media(max-height:540px)]:items-center [@media(max-height:540px)]:justify-between gap-5 [@media(max-height:540px)]:gap-8">
        <div className="max-w-lg min-w-0">
          <h1 className="font-display text-4xl sm:text-5xl md:text-7xl [@media(max-height:540px)]:text-4xl font-semibold tracking-tight leading-[0.98] text-[#dcd5c5] text-balance">
            The Missing
            <br />
            Lab Manual
          </h1>
          <p className="mt-3 md:mt-5 [@media(max-height:540px)]:mt-2 max-w-sm text-xs md:text-sm leading-relaxed text-[#8f897d]">
            He locked the doors. He hears everything.
          </p>

          <div className="mt-4 md:mt-7 [@media(max-height:540px)]:mt-3 w-full max-w-[20rem]">
            <div className="grid grid-cols-4 gap-1 bg-[#080909]/90 p-1 border border-[#dcd5c5]/15">
              {(['easy', 'normal', 'hard', 'nightmare'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => onChangeDifficulty(d)}
                  className={`py-1.5 text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                    difficulty === d
                      ? d === 'nightmare'
                        ? 'bg-[#4f0909] text-[#ffdad6] border border-[#b82822]/60'
                        : 'bg-[#8c1d18] text-[#ebe5d7]'
                      : 'text-[#8f897d] hover:text-[#dcd5c5]'
                  }`}
                >
                  {DIFFICULTY_CONFIG[d].label}
                </button>
              ))}
            </div>
            <p className={`mt-1.5 text-[11px] ${difficulty === 'nightmare' ? 'text-[#c96a66]' : 'text-[#7f7a6d]'}`}>
              {DIFFICULTY_CONFIG[difficulty].tagline}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start gap-2 w-full max-w-[16rem] [@media(max-height:540px)]:max-w-[14.5rem] shrink-0">
          <button
            onClick={onStart}
            className="w-full flex items-center justify-between px-5 py-2.5 md:py-3 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-xs md:text-sm tracking-[0.12em] uppercase border border-[#b03832]/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Play</span>
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>

          {hasSave && (
            <button
              onClick={onContinue}
              className="w-full flex items-center justify-between px-5 py-2 md:py-2.5 bg-[#0c0d0d] hover:bg-[#171919] border border-[#dcd5c5]/20 text-[#dcd5c5] font-medium text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Continue</span>
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={onOpenSettings}
            className="w-full flex items-center justify-between px-5 py-2 md:py-2.5 bg-transparent hover:bg-white/5 border border-[#dcd5c5]/12 text-[#b0a99b] font-medium text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Settings</span>
            <Settings className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setShowCredits((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-2 md:py-2.5 bg-transparent hover:bg-white/5 border border-[#dcd5c5]/12 text-[#b0a99b] font-medium text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Credits</span>
            <BookOpen className="w-3.5 h-3.5" />
          </button>

          {showCredits && (
            <div className="w-full border border-[#dcd5c5]/15 bg-[#080909]/95 p-3 text-xs leading-relaxed text-[#9e988b]">
              <p className="font-semibold text-[#dcd5c5]">The Missing Lab Manual</p>
              <p className="mt-1 text-[#c7c0b0]">
                Trauma from ankit sir and my gandmastri
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 text-[10px] sm:text-[11px] uppercase tracking-[0.1em] text-[#706b60] shrink-0">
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
          <Volume2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#020303]/90 p-4 pointer-events-auto">
      <div className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto border border-[#dcd5c5]/15 bg-[#090a0a] p-5 sm:p-7">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#7a7468] mb-1">
          <Pause className="w-3 h-3" />
          <span>Paused</span>
        </div>
        <h2 className="font-display text-2xl sm:text-3xl text-[#dcd5c5]">Don’t Breathe</h2>
        <div className="mt-5 flex flex-col gap-2">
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
