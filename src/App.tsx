import { useEffect, useRef, useState } from 'react';
import { MissingLabManualEngine } from './game/engine';
import {
  DEFAULT_SETTINGS,
  GamePhase,
  GameSettings,
  HudSnapshot,
  TeacherState,
} from './game/types';
import { MainMenu, PauseMenu } from './components/MainMenu';
import { SettingsModal } from './components/SettingsModal';
import { Hud } from './components/Hud';
import {
  ElectricalPuzzle,
  IntroPopup,
  ManualPuzzle,
  NoteReader,
} from './components/Puzzles';
import { ExamScene } from './components/ExamScene';
import { EndingOverlay } from './components/EndingOverlay';

const INITIAL_HUD: HudSnapshot = {
  phase: GamePhase.MENU,
  floorLabel: 'Ground Floor',
  roomLabel: 'Reception',
  stamina: 1,
  flashlightOn: true,
  crouching: false,
  hiding: false,
  hidingSpotLabel: null,
  interactPrompt: null,
  interactKind: null,
  inventory: [],
  activeNote: null,
  captureCount: 0,
  maxCaptures: 3,
  difficulty: 'normal',
  npcSpeech: null,
  teacherState: TeacherState.PATROL,
  teacherDistance: 15,
  chaseIntensity: 0,
  subtitle: null,
  objectiveHint: 'Explore the school for a way out.',
  electricalOpened: false,
  electricalSolved: false,
  gateLocksOpened: 0,
  pointerLocked: false,
  activeFailureEnding: null,
  studentName: 'You (Class X-A)',
  elapsedSeconds: 0,
  hasSave: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MissingLabManualEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const openGuide = () => {
    setGuideOpen(true);
    engineRef.current?.setExternalPause(true);
  };

  const closeGuide = () => {
    setGuideOpen(false);
    engineRef.current?.setExternalPause(false);
  };

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new MissingLabManualEngine(mountRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
    });
    engineRef.current = engine;
    setSettings(engine.getSettings());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // PC shortcut: N toggles the Escape Guide notebook; Esc closes it while open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hud.phase !== GamePhase.PLAYING) return;
      if (e.code === 'KeyN') {
        setGuideOpen((prev) => {
          const next = !prev;
          engineRef.current?.setExternalPause(next);
          return next;
        });
      } else if (e.code === 'Escape' && guideOpen) {
        e.stopPropagation();
        closeGuide();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [hud.phase, guideOpen]);

  useEffect(() => {
    if (hud.phase !== GamePhase.PLAYING && guideOpen) {
      setGuideOpen(false);
      engineRef.current?.setExternalPause(false);
    }
  }, [hud.phase, guideOpen]);

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.saveSettings(next);
  };

  return (
    <div className="relative w-dvw h-dvh overflow-hidden bg-[#050709]">
      {/* Dedicated WebGL Canvas Container (never torn down by React HUD updates) */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Main Menu */}
      {hud.phase === GamePhase.MENU && (
        <MainMenu
          hasSave={hud.hasSave}
          difficulty={settings.difficulty}
          onChangeDifficulty={(d) => handleSettingsChange({ ...settings, difficulty: d })}
          onStart={() => engineRef.current?.startNewGame()}
          onContinue={() => engineRef.current?.continueGame()}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {/* Brief Intro Internal Monologue Popup */}
      {hud.phase === GamePhase.INTRO && (
        <IntroPopup onBegin={() => engineRef.current?.beginFromIntro()} />
      )}

      {/* Active Gameplay HUD + Responsive Mobile Controls */}
      {hud.phase === GamePhase.PLAYING && (
        <Hud
          hud={hud}
          touchMode={settings.touchControls}
          onPause={() => engineRef.current?.pauseGame()}
          onOpenGuide={openGuide}
          onInteract={() => engineRef.current?.triggerInteract()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onSetSprint={(a) => engineRef.current?.setTouchSprint(a)}
          onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onTouchLook={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
          onOpenManualCombine={() => engineRef.current?.openManualPuzzle()}
          onDropItem={(id) => engineRef.current?.dropItem(id)}
          onDismissNpcSpeech={() => engineRef.current?.dismissNpcSpeech()}
        />
      )}

      {/* Reopenable Escape Guide Notebook Modal (Phone & PC) */}
      {hud.phase === GamePhase.PLAYING && guideOpen && (
        <IntroPopup mode="guide" onBegin={closeGuide} />
      )}

      {/* Capture Sting Flash */}
      {hud.phase === GamePhase.CAPTURE_STING && (
        <div className="fixed inset-0 z-30 flex items-end justify-center pb-12 sm:pb-16 pointer-events-none bg-[#2a0606]/35">
          <p className="font-display text-3xl md:text-5xl tracking-wide text-[#f2dfd4] drop-shadow-lg">
            {hud.captureCount >= hud.maxCaptures ? 'Final Capture.' : 'Caught.'}
          </p>
        </div>
      )}

      {/* Pause Menu */}
      {hud.phase === GamePhase.PAUSED && (
        <PauseMenu
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => engineRef.current?.startNewGame()}
          onOpenSettings={() => setSettingsOpen(true)}
          onMainMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Route A: Electrical Security Panel Puzzle */}
      {hud.phase === GamePhase.PUZZLE_ELECTRICAL && (
        <ElectricalPuzzle
          difficulty={settings.difficulty}
          onSolve={() => engineRef.current?.completeElectricalPuzzle()}
          onClose={() => engineRef.current?.closeOverlay()}
          onNoisePenalty={() => engineRef.current?.triggerPuzzleNoise()}
        />
      )}

      {/* Route B: Fake Lab Manual Name-Replacement Puzzle */}
      {hud.phase === GamePhase.PUZZLE_MANUAL && (
        <ManualPuzzle
          difficulty={settings.difficulty}
          initialName={hud.studentName}
          onComplete={(name) => engineRef.current?.completeManualPuzzle(name)}
          onClose={() => engineRef.current?.closeOverlay()}
          onNoisePenalty={() => engineRef.current?.triggerPuzzleNoise()}
        />
      )}

      {/* Environmental Clue Note Reader */}
      {hud.phase === GamePhase.NOTE_READ && hud.activeNote && (
        <NoteReader
          note={hud.activeNote}
          onClose={() => engineRef.current?.closeOverlay()}
        />
      )}

      {/* Classroom Maths Examination (Capture 1 & Capture 2) */}
      {hud.phase === GamePhase.EXAM && (
        <ExamScene
          captureNumber={hud.captureCount === 1 ? 1 : 2}
          onResult={(passed) => engineRef.current?.handleExamResult(passed)}
        />
      )}

      {/* Endings: Escape A, Escape B, and 5 Randomised Failure Endings */}
      {(hud.phase === GamePhase.ENDING_GATE ||
        hud.phase === GamePhase.ENDING_SUBMITTED ||
        hud.phase === GamePhase.ENDING_FAILURE) && (
        <EndingOverlay
          phase={hud.phase}
          failureId={hud.activeFailureEnding}
          elapsedSeconds={hud.elapsedSeconds}
          captureCount={hud.captureCount}
          maxCaptures={hud.maxCaptures}
          studentName={hud.studentName}
          onRestart={() => engineRef.current?.startNewGame()}
          onMainMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
