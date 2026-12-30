import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { NoteData } from '../game/types';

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
        className="relative w-full max-w-xl border border-[#dcd5c5]/20 bg-[#090a0a] p-6 md:p-8 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {mode === 'guide' && (
          <button
            onClick={onBegin}
            aria-label="Close escape guide"
            className="absolute top-4 right-4 p-1.5 text-[#8f897d] hover:text-[#dcd5c5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <p className="text-[11px] uppercase tracking-[0.2em] text-[#8c1d18] mb-2">
          {mode === 'guide' ? 'Escape Notebook · Delhi Public School' : 'Delhi Public School · 11:20 PM'}
        </p>
        <h2 className="font-display text-2xl md:text-3xl text-[#dcd5c5]">
          {mode === 'guide' ? 'How To Escape' : 'You are locked inside.'}
        </h2>
        <p className="mt-2 text-xs md:text-sm text-[#9e988b] leading-relaxed">
          {mode === 'guide'
            ? 'Two ways out of the building. Game is paused while reading.'
            : 'Your teacher is patrolling the building from the upper floors. There are two ways out:'}
        </p>

        <div className="mt-5 space-y-3 text-xs md:text-sm">
          <div className="border-l-2 border-[#8c1d18] bg-[#0e1010] px-4 py-3">
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#dcd5c5]">
              Route 1 · Escape Through The Main Gate
            </p>
            <ul className="mt-1.5 space-y-1 text-[#a8a193] leading-relaxed">
              <li>1. Find the <span className="text-[#dcd5c5]">Crowbar</span> in the Ground Floor <span className="text-[#dcd5c5]">Storage Room</span> and pry open the <span className="text-[#dcd5c5]">Electrical Panel</span> beside the gate to cut power.</li>
              <li>2. Unlock all 3 gate padlocks with keys from the <span className="text-[#dcd5c5]">Library (1F)</span>, <span className="text-[#dcd5c5]">Computer Lab (2F)</span>, and <span className="text-[#dcd5c5]">Principal&apos;s Office (GF)</span> — the Office Key is in the <span className="text-[#dcd5c5]">Staff Room (1F)</span>.</li>
            </ul>
          </div>

          <div className="border-l-2 border-[#dcd5c5]/45 bg-[#0e1010] px-4 py-3">
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#dcd5c5]">
              Route 2 · Submit A Fake Lab Manual
            </p>
            <ul className="mt-1.5 space-y-1 text-[#a8a193] leading-relaxed">
              <li>1. Use the <span className="text-[#dcd5c5]">Crowbar</span> to open the boarded <span className="text-[#dcd5c5]">Archive (2F)</span> and take another student&apos;s Lab Manual.</li>
              <li>2. Collect <span className="text-[#dcd5c5]">Isopropyl Alcohol</span> (<span className="text-[#dcd5c5]">Science Lab, 1F</span>) and a <span className="text-[#dcd5c5]">Blue Gel Pen</span> (<span className="text-[#dcd5c5]">Maths Dept, 1F</span>). Open your Bag (or press <span className="text-[#dcd5c5]">M</span>) to replace the name, then hand it to him.</li>
            </ul>
          </div>
        </div>

        <p className="mt-4 text-[11px] text-[#7f796d] leading-relaxed">
          <span className="text-[#b5afa2]">Survive:</span> Press <span className="text-[#dcd5c5]">C</span> to crouch quietly, avoid buckets and creaky boards, and press <span className="text-[#dcd5c5]">E</span> to hide in cupboards, lockers, or under desks. Tap the notebook icon at the top anytime (or press <span className="text-[#dcd5c5]">N</span>). Three captures and it&apos;s over.
        </p>

        <button
          onClick={onBegin}
          className="mt-6 w-full py-3 bg-[#8c1d18] hover:bg-[#a3241e] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.16em] transition-colors cursor-pointer"
        >
          {mode === 'guide' ? 'Close Notebook' : 'Begin'}
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------
// 2. ABSTRACT FICTIONAL ELECTRICAL SECURITY PUZZLE
// ---------------------------------------------------
interface ElectricalPuzzleProps {
  onSolve: () => void;
  onClose: () => void;
}

const TARGET_PATTERN = [1, 3, 2, 0]; // 4 abstract magnetic lock relay switches

export const ElectricalPuzzle: React.FC<ElectricalPuzzleProps> = ({ onSolve, onClose }) => {
  // Start scrambled
  const [rotations, setRotations] = useState([0, 1, 0, 2]);
  const [solved, setSolved] = useState(false);

  const rotateDial = (idx: number) => {
    if (solved) return;
    const next = [...rotations];
    next[idx] = (next[idx] + 1) % 4;
    setRotations(next);

    if (next.every((val, i) => val === TARGET_PATTERN[i])) {
      setSolved(true);
      window.setTimeout(onSolve, 650);
    }
  };

  const labels = ['Alpha', 'Beta', 'Gamma', 'Delta'];
  const deg = (v: number) => v * 90;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#020303]/92 p-4 pointer-events-auto">
      <div className="w-full max-w-md border border-[#dcd5c5]/20 bg-[#0b0d0d] p-6">
        <div className="flex items-center justify-between border-b border-[#dcd5c5]/10 pb-3">
          <div>
            <h2 className="font-display text-2xl text-[#dcd5c5]">Gate Relay Panel</h2>
            <p className="text-xs text-[#7a7468] mt-0.5">
              Align all four relays.
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-[#8f897d] hover:text-[#dcd5c5] cursor-pointer" aria-label="Close panel">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4">
          {rotations.map((val, i) => {
            const aligned = val === TARGET_PATTERN[i];
            return (
              <button
                key={labels[i]}
                onClick={() => rotateDial(i)}
                className={`flex flex-col items-center p-4 border transition-colors cursor-pointer ${
                  aligned
                    ? 'bg-[#121f17] border-[#3d8254]'
                    : 'bg-[#080909] border-[#dcd5c5]/15 hover:border-[#8c1d18]'
                }`}
              >
                <div className="w-16 h-16 rounded-full border-2 border-[#dcd5c5]/20 flex items-center justify-center relative">
                  <div
                    className="w-10 h-1.5 transition-transform duration-150"
                    style={{
                      transform: `rotate(${deg(val)}deg)`,
                      backgroundColor: aligned ? '#4a9e66' : '#8c1d18',
                    }}
                  />
                  <div className="absolute -top-1.5 w-2 h-2 bg-[#dcd5c5]/45" />
                </div>
                <span className="mt-3 text-xs font-medium text-[#dcd5c5]">{labels[i]}</span>
                <span className="text-[11px] font-mono-tab text-[#7a7468]">
                  {aligned ? 'Aligned' : `${val + 1} / 4`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between text-xs border-t border-[#dcd5c5]/10 pt-3">
          <span className={solved ? 'text-[#52ad70] font-medium' : 'text-[#7a7468]'}>
            {solved ? 'Power cut.' : `${rotations.filter((v, i) => v === TARGET_PATTERN[i]).length} / 4`}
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
// 3. FICTIONAL FAKE LAB MANUAL NAME-REPLACEMENT PUZZLE
// ---------------------------------------------------
interface ManualPuzzleProps {
  initialName: string;
  onComplete: (name: string) => void;
  onClose: () => void;
}

export const ManualPuzzle: React.FC<ManualPuzzleProps> = ({
  initialName,
  onComplete,
  onClose,
}) => {
  const [scrubs, setScrubs] = useState(0); // 0..4 taps to fade old sticker
  const [nameInput, setNameInput] = useState(
    initialName.startsWith('You') ? '' : initialName
  );
  const [finished, setFinished] = useState(false);

  const labelCleared = scrubs >= 4;
  const oldOpacity = Math.max(0, 1 - scrubs * 0.25);

  const handleFinish = () => {
    const clean = nameInput.trim() || 'Student (Class X-A)';
    setFinished(true);
    window.setTimeout(() => onComplete(clean), 600);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040607]/88 p-4 pointer-events-auto">
      <div className="w-full max-w-lg border border-[#4a4235] bg-[#131210] p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-2xl text-[#efe9dc]">Lab Manual Cover</h2>
            <p className="text-xs text-[#9e9686] mt-0.5">
              Fictional game puzzle: clear the old label, then write your own name.
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-[#a8a090] hover:text-white cursor-pointer" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual Notebook Cover */}
        <div className="mt-5 mx-auto max-w-sm rounded-sm border-2 border-[#3b2c1a] bg-[#6e4e2d] p-6 shadow-inner">
          <div className="text-center border-b border-[#f0e5c8]/30 pb-2">
            <p className="font-display text-lg text-[#f2e8cf] tracking-wide">MATHEMATICS</p>
            <p className="text-[11px] text-[#e3d2ae]">PRACTICAL LAB MANUAL · CLASS X</p>
          </div>

          <div className="mt-5 bg-[#ebe4d1] text-[#1c2228] p-4 rounded-xs border border-[#9e9581] min-h-[112px] flex flex-col justify-center">
            <span className="text-[10px] text-[#5e574a]">Student Name</span>
            {!labelCleared ? (
              <div className="mt-1 flex items-center justify-between gap-2">
                <span
                  className="font-hand text-2xl text-[#2b3440] transition-opacity duration-200"
                  style={{ opacity: oldOpacity }}
                >
                  Aarav Sharma — X-B
                </span>
              </div>
            ) : (
              <input
                type="text"
                maxLength={24}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Type your name here..."
                className="mt-1 w-full bg-transparent border-b border-[#254d80] font-hand text-2xl text-[#1c4070] focus:outline-none placeholder:text-[#7f786a]"
                autoFocus
              />
            )}
            <div className="mt-2 flex items-center justify-between text-[10px] text-[#6d6658]">
              <span>Class X · Sec A</span>
              <span>Session 2026–27</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="mt-5 flex flex-col gap-2.5">
          {!labelCleared ? (
            <button
              onClick={() => setScrubs((s) => Math.min(4, s + 1))}
              className="w-full py-2.5 bg-[#2d4a57] hover:bg-[#385c6b] text-[#ebe5d7] font-semibold text-xs uppercase tracking-[0.12em] cursor-pointer"
            >
              Scrub Label ({scrubs}/4)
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040607]/80 p-4 pointer-events-auto">
      <div className="w-full max-w-md exam-paper p-7 shadow-2xl border border-[#bfb49d]">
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
