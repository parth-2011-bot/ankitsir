import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Pause,
  Hand,
  Footprints,
  ArrowDownToLine,
  KeyRound,
  Wrench,
  BookOpen,
  NotebookPen,
  FlaskConical,
  PenLine,
  Box,
} from 'lucide-react';
import {
  HudSnapshot,
  ITEM_DEFS,
  ItemId,
  TeacherState,
  TouchControlsMode,
} from '../game/types';

interface HudProps {
  hud: HudSnapshot;
  touchMode: TouchControlsMode;
  onPause: () => void;
  onOpenGuide: () => void;
  onInteract: () => void;
  onToggleCrouch: () => void;
  onSetSprint: (active: boolean) => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onOpenManualCombine: () => void;
  onDropItem: (id: ItemId) => void;
  onDismissNpcSpeech: () => void;
}

function ItemIcon({ id }: { id: ItemId }) {
  switch (id) {
    case 'crowbar':
      return <Wrench className="w-4 h-4 text-[#b39c88]" />;
    case 'staff_key':
    case 'gate_key_brass':
    case 'gate_key_iron':
    case 'gate_key_master':
      return <KeyRound className="w-4 h-4 text-[#dcd5c5]" />;
    case 'lab_manual_raw':
    case 'lab_manual_ready':
      return <BookOpen className="w-4 h-4 text-[#c2b59c]" />;
    case 'isopropyl_alcohol':
      return <FlaskConical className="w-4 h-4 text-[#7b9ea6]" />;
    case 'blue_pen':
      return <PenLine className="w-4 h-4 text-[#6d88ad]" />;
    default:
      return <Box className="w-4 h-4 text-[#9e9b95]" />;
  }
}

export const Hud: React.FC<HudProps> = ({
  hud,
  touchMode,
  onPause,
  onOpenGuide,
  onInteract,
  onToggleCrouch,
  onSetSprint,
  onTouchMove,
  onTouchLook,
  onOpenManualCombine,
  onDropItem,
  onDismissNpcSpeech,
}) => {
  const [bagOpen, setBagOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ItemId | null>(null);
  const joyZoneRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const lookZoneRef = useRef<HTMLDivElement | null>(null);

  const onTouchMoveRef = useRef(onTouchMove);
  const onTouchLookRef = useRef(onTouchLook);
  onTouchMoveRef.current = onTouchMove;
  onTouchLookRef.current = onTouchLook;

  const isTouchDevice =
    typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const showTouch = touchMode === 'on' || (touchMode === 'auto' && isTouchDevice);

  const canCombineManual =
    hud.inventory.includes('lab_manual_raw') &&
    hud.inventory.includes('isopropyl_alcohol') &&
    hud.inventory.includes('blue_pen');

  // Direct DOM multi-touch joystick & swipe look (ZERO React re-renders while moving/looking!)
  useEffect(() => {
    if (!showTouch) return;
    const joyZone = joyZoneRef.current;
    const joyKnob = joyKnobRef.current;
    const lookZone = lookZoneRef.current;

    const MAX_R = 46;
    let joyTouchId: number | null = null;
    let joyOriginX = 0;
    let joyOriginY = 0;

    let lookTouchId: number | null = null;
    let lookLastX = 0;
    let lookLastY = 0;

    const resetJoy = () => {
      joyTouchId = null;
      if (joyKnob) {
        joyKnob.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      onTouchMoveRef.current(0, 0);
    };

    const onJoyStart = (e: TouchEvent) => {
      if (joyTouchId !== null) return;
      const t = e.changedTouches[0];
      if (!t || !joyZone) return;
      e.preventDefault();
      joyTouchId = t.identifier;
      const rect = joyZone.getBoundingClientRect();
      joyOriginX = rect.left + rect.width / 2;
      joyOriginY = rect.top + rect.height / 2;
      const dx = t.clientX - joyOriginX;
      const dy = t.clientY - joyOriginY;
      const dist = Math.hypot(dx, dy);
      const scale = dist > MAX_R ? MAX_R / dist : 1;
      const cx = dx * scale;
      const cy = dy * scale;
      if (joyKnob) {
        joyKnob.style.transform = `translate3d(${cx}px, ${cy}px, 0px)`;
      }
      onTouchMoveRef.current(cx / MAX_R, cy / MAX_R);
    };

    const onJoyMove = (e: TouchEvent) => {
      if (joyTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === joyTouchId) {
          e.preventDefault();
          const dx = t.clientX - joyOriginX;
          const dy = t.clientY - joyOriginY;
          const dist = Math.hypot(dx, dy);
          const scale = dist > MAX_R ? MAX_R / dist : 1;
          const cx = dx * scale;
          const cy = dy * scale;
          if (joyKnob) {
            joyKnob.style.transform = `translate3d(${cx}px, ${cy}px, 0px)`;
          }
          onTouchMoveRef.current(cx / MAX_R, cy / MAX_R);
          return;
        }
      }
    };

    const onJoyEnd = (e: TouchEvent) => {
      if (joyTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) {
          resetJoy();
          return;
        }
      }
    };

    const onLookStart = (e: TouchEvent) => {
      if (lookTouchId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      e.preventDefault();
      lookTouchId = t.identifier;
      lookLastX = t.clientX;
      lookLastY = t.clientY;
    };

    const onLookMove = (e: TouchEvent) => {
      if (lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          e.preventDefault();
          const dx = t.clientX - lookLastX;
          const dy = t.clientY - lookLastY;
          lookLastX = t.clientX;
          lookLastY = t.clientY;
          onTouchLookRef.current(dx, dy);
          return;
        }
      }
    };

    const onLookEnd = (e: TouchEvent) => {
      if (lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookTouchId) {
          lookTouchId = null;
          return;
        }
      }
    };

    const opts: AddEventListenerOptions = { passive: false };
    joyZone?.addEventListener('touchstart', onJoyStart, opts);
    joyZone?.addEventListener('touchmove', onJoyMove, opts);
    joyZone?.addEventListener('touchend', onJoyEnd);
    joyZone?.addEventListener('touchcancel', onJoyEnd);

    lookZone?.addEventListener('touchstart', onLookStart, opts);
    lookZone?.addEventListener('touchmove', onLookMove, opts);
    lookZone?.addEventListener('touchend', onLookEnd);
    lookZone?.addEventListener('touchcancel', onLookEnd);

    return () => {
      joyZone?.removeEventListener('touchstart', onJoyStart);
      joyZone?.removeEventListener('touchmove', onJoyMove);
      joyZone?.removeEventListener('touchend', onJoyEnd);
      joyZone?.removeEventListener('touchcancel', onJoyEnd);

      lookZone?.removeEventListener('touchstart', onLookStart);
      lookZone?.removeEventListener('touchmove', onLookMove);
      lookZone?.removeEventListener('touchend', onLookEnd);
      lookZone?.removeEventListener('touchcancel', onLookEnd);

      onTouchMoveRef.current(0, 0);
    };
  }, [showTouch]);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Subtle Horror Vignette & Chase Red Flash */}
      <div className="absolute inset-0 horror-vignette" />
      {hud.teacherState === TeacherState.CHASE && (
        <div className="absolute inset-0 chase-vignette transition-opacity duration-300" />
      )}

      {/* Hiding locker slats / desk silhouette framing */}
      {hud.hiding && (
        <div className="absolute inset-0">
          {hud.hidingSpotLabel?.toLowerCase().includes('desk') ? (
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(4,5,6,0.92) 0%, rgba(4,5,6,0.88) 28%, transparent 36%, transparent 78%, rgba(4,5,6,0.7) 100%)',
              }}
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{
                background:
                  'repeating-linear-gradient(to bottom, rgba(4,6,7,0.93) 0px, rgba(4,6,7,0.93) 34px, transparent 34px, transparent 58px)',
                boxShadow: 'inset 0 0 180px rgba(0,0,0,0.95)',
              }}
            />
          )}
        </div>
      )}

      {/* Top Left: Stark Location Only */}
      <div className="absolute top-4 left-4 md:top-5 md:left-5 right-48 flex flex-col gap-0.5">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#b0a99b]">
          <span className="font-medium text-[#e0d9c8] truncate">{hud.roomLabel}</span>
          <span aria-hidden="true" className="text-[#696358]">·</span>
          <span className="whitespace-nowrap">{hud.floorLabel}</span>
        </div>
      </div>

      {/* Top Right: Capture Tally (3 Chances) + Notebook Guide + Bag + Pause (works on both Phone & PC) */}
      <div className="absolute top-3.5 right-3.5 md:top-5 md:right-5 flex items-center gap-2 pointer-events-auto">
        <div className="hidden sm:flex items-center gap-1.5 mr-0.5" title={`Remaining chances (${Math.max(0, hud.maxCaptures - hud.captureCount)}/${hud.maxCaptures})`}>
          {Array.from({ length: hud.maxCaptures }).map((_, i) => {
            const lost = i < hud.captureCount;
            return (
              <span
                key={i}
                className={`inline-block w-2.5 h-2.5 border ${
                  lost
                    ? 'bg-[#8c1d18] border-[#8c1d18]'
                    : 'bg-transparent border-[#dcd5c5]/65'
                }`}
              />
            );
          })}
        </div>

        <button
          onClick={onOpenGuide}
          className="flex items-center gap-1.5 px-2.5 py-2 md:py-1.5 bg-[#090a0a]/90 hover:bg-[#1a1d1d] border border-[#dcd5c5]/25 text-[#ebe5d7] text-xs cursor-pointer"
          aria-label="How to escape notebook"
          title="Escape Guide (N)"
        >
          <NotebookPen className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#dcd5c5]" />
          <span className="hidden md:inline text-[11px] uppercase tracking-[0.08em]">Guide</span>
        </button>

        <button
          onClick={() => setBagOpen((v) => !v)}
          className="flex items-center gap-1.5 px-2.5 py-2 md:py-1.5 bg-[#090a0a]/90 hover:bg-[#1a1d1d] border border-[#dcd5c5]/20 text-[#dcd5c5] text-xs cursor-pointer"
          aria-label="Toggle inventory"
        >
          <Backpack className="w-4 h-4 md:w-3.5 md:h-3.5" />
          <span className="font-mono-tab">{hud.inventory.length}</span>
        </button>

        <button
          onClick={onPause}
          className="p-2 md:p-1.5 bg-[#090a0a]/90 hover:bg-[#1a1d1d] border border-[#dcd5c5]/20 text-[#dcd5c5] cursor-pointer"
          aria-label="Pause game"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Center Reticle */}
      {!hud.hiding && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div
            className={`w-1.5 h-1.5 rounded-full transition-transform duration-100 ${
              hud.interactPrompt
                ? 'bg-[#dcd5c5] scale-150'
                : 'bg-[#dcd5c5]/40 scale-100'
            }`}
          />
        </div>
      )}

      {/* Center-Bottom Interaction Prompt */}
      {hud.interactPrompt && (
        <div className="absolute bottom-28 md:bottom-32 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-[#050606]/92 border border-[#dcd5c5]/25 text-xs md:text-sm font-medium text-[#ebe5d7] tracking-wide whitespace-nowrap">
          {hud.interactPrompt}
        </div>
      )}

      {/* Class 10-A Guy Speech Text Box */}
      {hud.npcSpeech && (
        <button
          type="button"
          onClick={onDismissNpcSpeech}
          className="absolute bottom-24 md:bottom-28 left-1/2 -translate-x-1/2 w-[min(90vw,28rem)] text-left bg-[#090b0a]/96 border border-[#dcd5c5]/35 px-4 py-3 pointer-events-auto cursor-pointer shadow-2xl"
        >
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#a89f8d] mb-1">
            <span>{hud.npcSpeech.speaker}</span>
            <span className="text-[#787163]">Tap to close</span>
          </div>
          <p className="font-display text-base md:text-lg text-[#f0e9da] leading-snug">
            “{hud.npcSpeech.text}”
          </p>
        </button>
      )}

      {/* Whisper Subtitle (Terse world/teacher cues) */}
      {hud.subtitle && !hud.npcSpeech && (
        <div className="absolute bottom-16 md:bottom-20 left-1/2 -translate-x-1/2 max-w-md text-center px-4">
          <p className="font-display italic text-sm md:text-base text-[#dcd5c5] drop-shadow-[0_2px_8px_rgba(0,0,0,0.98)]">
            {hud.subtitle}
          </p>
        </div>
      )}

      {/* Bottom Center: Subtle Stamina Bar + Crouch/Hidden state */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-3">
        <div className="w-24 h-1 bg-[#dcd5c5]/20 overflow-hidden">
          <div
            className={`h-full ${
              hud.stamina < 0.25 ? 'bg-[#8c1d18]' : 'bg-[#dcd5c5]/85'
            }`}
            style={{ width: `${Math.round(hud.stamina * 100)}%` }}
          />
        </div>
        {!showTouch && (hud.crouching || hud.hiding) && (
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] whitespace-nowrap">
            {hud.crouching && <span className="text-[#dcd5c5]">Crouch</span>}
            {hud.hiding && <span className="text-[#b83e38]">Hidden</span>}
          </div>
        )}
      </div>

      {/* Compact Desktop Inventory Strip (Bottom-Left) */}
      {!showTouch && hud.inventory.length > 0 && !bagOpen && (
        <div className="absolute bottom-5 left-5 flex items-center gap-1.5 pointer-events-auto">
          {hud.inventory.map((id) => (
            <button
              key={id}
              onClick={() => {
                setSelectedItem(id);
                setBagOpen(true);
              }}
              title={ITEM_DEFS[id].name}
              className="w-9 h-9 flex items-center justify-center bg-[#080909]/90 border border-[#dcd5c5]/15 hover:border-[#8c1d18] cursor-pointer"
            >
              <ItemIcon id={id} />
            </button>
          ))}
        </div>
      )}

      {/* Expanded Inventory Panel */}
      {bagOpen && (
        <div className="absolute top-16 right-5 w-72 bg-[#090a0a]/96 border border-[#dcd5c5]/20 p-4 pointer-events-auto">
          <div className="flex items-center justify-between border-b border-[#dcd5c5]/10 pb-2 mb-3">
            <span className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#dcd5c5]">Bag</span>
            <button
              onClick={() => setBagOpen(false)}
              className="text-xs text-[#7a7468] hover:text-[#dcd5c5] cursor-pointer"
            >
              Close
            </button>
          </div>
          {hud.inventory.length === 0 ? (
            <p className="text-xs text-[#6e695f] py-3">Empty.</p>
          ) : (
            <div className="space-y-1.5">
              {hud.inventory.map((id) => {
                const def = ITEM_DEFS[id];
                const active = selectedItem === id;
                return (
                  <button
                    key={id}
                    onClick={() => setSelectedItem(id)}
                    className={`w-full flex items-center gap-2.5 p-2 text-left border cursor-pointer ${
                      active
                        ? 'bg-[#171212] border-[#8c1d18]'
                        : 'bg-[#0e1010] border-[#dcd5c5]/10 hover:border-[#dcd5c5]/25'
                    }`}
                  >
                    <ItemIcon id={id} />
                    <span className="text-xs text-[#dcd5c5] font-medium truncate">{def.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {selectedItem && hud.inventory.includes(selectedItem) && (
            <div className="mt-3 pt-3 border-t border-[#dcd5c5]/10">
              <p className="text-xs text-[#9e988b] leading-relaxed">
                {ITEM_DEFS[selectedItem].description}
              </p>
              {ITEM_DEFS[selectedItem].droppable && (
                <button
                  onClick={() => {
                    onDropItem(selectedItem);
                    setSelectedItem(null);
                  }}
                  className="mt-2.5 w-full py-1.5 text-xs bg-[#171919] hover:bg-[#222525] border border-[#dcd5c5]/15 text-[#dcd5c5] cursor-pointer"
                >
                  Drop to Distract (G)
                </button>
              )}
            </div>
          )}

          {canCombineManual && (
            <button
              onClick={() => {
                setBagOpen(false);
                onOpenManualCombine();
              }}
              className="mt-3 w-full py-2 text-xs font-semibold uppercase tracking-[0.12em] bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] cursor-pointer"
            >
              Prepare Fake Manual
            </button>
          )}
        </div>
      )}

      {/* Subtle Pointer-Lock Help Hint on Desktop */}
      {!showTouch && !hud.pointerLocked && !bagOpen && (
        <div className="absolute bottom-5 right-5 text-[10px] uppercase tracking-[0.12em] text-[#666158]">
          Click to lock · or drag
        </div>
      )}

      {/* ================================================= */}
      {/* RESPONSIVE MOBILE LANDSCAPE TOUCH CONTROLS        */}
      {/* ================================================= */}
      {showTouch && (
        <>
          {/* Right-side invisible swipe look area (touch-none prevents browser scroll/pan jitter) */}
          <div
            ref={lookZoneRef}
            className="absolute top-16 bottom-28 right-0 w-3/5 pointer-events-auto touch-none"
          />

          {/* Left Virtual Joystick (updated via direct DOM transform for 0-lag) */}
          <div
            ref={joyZoneRef}
            className="absolute bottom-6 left-6 w-32 h-32 rounded-full border border-[#dcd5c5]/25 bg-[#050606]/55 flex items-center justify-center pointer-events-auto touch-none"
          >
            <div className="w-2 h-2 rounded-full bg-[#dcd5c5]/25 pointer-events-none" />
            <div
              ref={joyKnobRef}
              className="absolute w-12 h-12 rounded-full bg-[#8c1d18]/80 border border-[#dcd5c5]/55 pointer-events-none will-change-transform"
              style={{ transform: 'translate3d(0px, 0px, 0px)' }}
            />
          </div>

          {/* Right Thumb Action Cluster (clean 3-button layout with touch-none pointer targets) */}
          <div className="absolute bottom-6 right-5 flex flex-col gap-2.5 pointer-events-auto touch-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onInteract();
              }}
              className="w-32 h-12 flex items-center justify-center gap-2 bg-[#8c1d18]/92 active:bg-[#a3241e] text-[#ebe5d7] text-xs font-bold uppercase tracking-wider border border-[#dcd5c5]/25 touch-none"
            >
              <Hand className="w-4 h-4" />
              <span>Use</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleCrouch();
                }}
                className={`w-[59px] h-12 flex flex-col items-center justify-center border text-[10px] font-medium uppercase tracking-wider touch-none ${
                  hud.crouching
                    ? 'bg-[#221717]/92 border-[#8c1d18] text-[#ebe5d7]'
                    : 'bg-[#080909]/82 border-[#dcd5c5]/20 text-[#cfc9bc]'
                }`}
              >
                <ArrowDownToLine className="w-4 h-4" />
                <span>Crouch</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSetSprint(true);
                }}
                onPointerUp={() => onSetSprint(false)}
                onPointerCancel={() => onSetSprint(false)}
                onPointerLeave={() => onSetSprint(false)}
                className="w-[59px] h-12 flex flex-col items-center justify-center bg-[#080909]/82 active:bg-[#1e2121] border border-[#dcd5c5]/20 text-[#cfc9bc] text-[10px] font-medium uppercase tracking-wider touch-none"
              >
                <Footprints className="w-4 h-4" />
                <span>Run</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
