import React from 'react';
import { X } from 'lucide-react';
import { Difficulty, DIFFICULTY_CONFIG, GameSettings, GraphicsQuality, TouchControlsMode } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020303]/92 p-3 sm:p-4 pointer-events-auto">
      <div className="w-full max-w-md border border-[#dcd5c5]/15 bg-[#090a0a] p-4 sm:p-6 max-h-[calc(100dvh-1.5rem)] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#dcd5c5]/10 pb-3">
          <h2 className="font-display text-2xl text-[#dcd5c5]">Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 text-[#a8a090] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm">
          <SliderRow
            label="Master Volume"
            value={settings.masterVolume}
            min={0}
            max={1}
            step={0.05}
            display={`${Math.round(settings.masterVolume * 100)}%`}
            onChange={(v) => update('masterVolume', v)}
          />
          <SliderRow
            label="Music & Chase Tension"
            value={settings.musicVolume}
            min={0}
            max={1}
            step={0.05}
            display={`${Math.round(settings.musicVolume * 100)}%`}
            onChange={(v) => update('musicVolume', v)}
          />
          <SliderRow
            label="Sound Effects"
            value={settings.sfxVolume}
            min={0}
            max={1}
            step={0.05}
            display={`${Math.round(settings.sfxVolume * 100)}%`}
            onChange={(v) => update('sfxVolume', v)}
          />
          <SliderRow
            label="Mouse Sensitivity"
            value={settings.mouseSensitivity}
            min={0.3}
            max={2.4}
            step={0.1}
            display={`${settings.mouseSensitivity.toFixed(1)}×`}
            onChange={(v) => update('mouseSensitivity', v)}
          />
          <SliderRow
            label="Mobile Look Sensitivity"
            value={settings.mobileSensitivity}
            min={0.4}
            max={2.4}
            step={0.1}
            display={`${settings.mobileSensitivity.toFixed(1)}×`}
            onChange={(v) => update('mobileSensitivity', v)}
          />
          <SliderRow
            label="Brightness"
            value={settings.brightness}
            min={0.75}
            max={1.75}
            step={0.05}
            display={`${Math.round(settings.brightness * 100)}%`}
            onChange={(v) => update('brightness', v)}
          />

          <div className="pt-2">
            <label className="block text-xs text-[#a8a090] mb-2">Difficulty</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#090b0c] p-1 border border-white/10">
              {(['easy', 'normal', 'hard', 'nightmare'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => update('difficulty', d)}
                  className={`py-1.5 text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                    settings.difficulty === d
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
            <p className={`mt-1.5 text-[11px] ${settings.difficulty === 'nightmare' ? 'text-[#c96a66]' : 'text-[#7a7468]'}`}>
              {DIFFICULTY_CONFIG[settings.difficulty].tagline}
            </p>
          </div>

          <div className="pt-1">
            <label className="block text-xs text-[#a8a090] mb-2">Graphics Quality</label>
            <div className="grid grid-cols-3 gap-1.5 bg-[#090b0c] p-1 border border-white/10">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => update('graphicsQuality', q)}
                  className={`py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-[#8c1d18] text-[#ebe5d7]'
                      : 'text-[#8f897d] hover:text-[#dcd5c5]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#8f897d] mb-2">Touch Controls</label>
            <div className="grid grid-cols-3 gap-1.5 bg-[#050606] p-1 border border-[#dcd5c5]/10">
              {(['auto', 'on', 'off'] as TouchControlsMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => update('touchControls', m)}
                  className={`py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    settings.touchControls === m
                      ? 'bg-[#8c1d18] text-[#ebe5d7]'
                      : 'text-[#8f897d] hover:text-[#dcd5c5]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-6 w-full py-2.5 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({ label, value, min, max, step, display, onChange }) => (
  <div>
    <div className="flex items-center justify-between mb-1.5">
      <span className="text-xs text-[#b5afa2]">{label}</span>
      <span className="text-xs font-mono-tab text-[#dcd5c5]">{display}</span>
    </div>
    <input
      type="range"
      className="school-slider w-full"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);
