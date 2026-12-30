import React, { useEffect, useMemo, useRef, useState } from 'react';
import { pickExamQuestion, validateExamAnswer } from '../game/mathQuestions';
import { SchoolAudioEngine } from '../game/audio';

interface ExamSceneProps {
  captureNumber: 1 | 2;
  onResult: (passed: boolean) => void;
}

export const ExamScene: React.FC<ExamSceneProps> = ({ captureNumber, onResult }) => {
  const question = useMemo(() => pickExamQuestion(captureNumber), [captureNumber]);
  const totalTime = captureNumber === 1 ? 75 : 90;

  const [timeLeft, setTimeLeft] = useState(totalTime);
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'answering' | 'checking' | 'correct' | 'wrong'>('answering');
  const [teacherLine, setTeacherLine] = useState<string>(
    captureNumber === 1 ? 'Sit. Answer.' : 'Again. Answer.'
  );
  const audioRef = useRef<SchoolAudioEngine | null>(null);

  useEffect(() => {
    const a = new SchoolAudioEngine();
    a.unlock();
    a.playChalkScrape();
    audioRef.current = a;
    return () => {
      a.dispose();
    };
  }, []);

  useEffect(() => {
    if (status !== 'answering') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setStatus('wrong');
          setTeacherLine('Time.');
          window.setTimeout(() => onResult(false), 1850);
          return 0;
        }
        const next = prev - 1;
        if (next <= 12) audioRef.current?.playExamTick(true);
        else if (next % 5 === 0) audioRef.current?.playExamTick(false);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, onResult]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (status !== 'answering') return;
    audioRef.current?.playChalkScrape();
    setStatus('checking');
    setTeacherLine('...');

    window.setTimeout(() => {
      const ok = validateExamAnswer(question, answer);
      if (ok) {
        setStatus('correct');
        setTeacherLine(captureNumber === 1 ? 'Go.' : 'One chance left.');
        window.setTimeout(() => onResult(true), 2100);
      } else {
        setStatus('wrong');
        setTeacherLine(`Wrong. ${question.canonicalDisplay}.`);
        window.setTimeout(() => onResult(false), 2300);
      }
    }, 950);
  };

  const insertSymbol = (sym: string) => {
    if (status !== 'answering') return;
    setAnswer((prev) => prev + sym);
  };

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const formatted = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-40 flex flex-col [@media(max-height:540px)]:flex-row items-center [@media(max-height:540px)]:items-stretch justify-between [@media(max-height:540px)]:justify-center gap-3 md:gap-4 pl-[max(0.9rem,env(safe-area-inset-left))] pr-[max(0.9rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-8 overflow-y-auto pointer-events-auto">
      {/* Subtle top dimming so the 3D classroom & teacher billboard peek beside the chalkboard */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(6,10,8,0.12) 25%, rgba(4,6,5,0.78) 100%)',
        }}
      />

      {/* TOP / LEFT: Blackboard Question Overlay aligned with classroom front */}
      <div className="relative z-10 w-full max-w-2xl [@media(max-height:540px)]:w-1/2 [@media(max-height:540px)]:flex [@media(max-height:540px)]:flex-col [@media(max-height:540px)]:justify-between chalkboard-surface border-[6px] sm:border-[10px] border-[#422c19] shadow-2xl px-4 py-3 sm:px-6 sm:py-5 md:px-9 md:py-7">
        <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#b8c4bc] border-b border-white/15 pb-1.5 sm:pb-2 gap-2">
          <span className="truncate">
            {captureNumber === 1 ? 'First Examination' : 'Second Examination'} · {question.topic}
          </span>
          <span
            className={`font-mono-tab text-xs sm:text-sm font-semibold shrink-0 ${
              timeLeft <= 15 ? 'text-[#c93832]' : 'text-[#dcd5c5]'
            }`}
          >
            {formatted}
          </span>
        </div>

        <p className="mt-2.5 sm:mt-4 font-hand text-xl sm:text-2xl md:text-4xl [@media(max-height:540px)]:text-2xl leading-snug text-[#eef3ef] whitespace-pre-line tracking-wide">
          {question.questionText}
        </p>

        <p className="mt-2 sm:mt-4 text-xs md:text-sm italic text-[#d5ccb3] min-h-[1.2rem]">
          {teacherLine}
        </p>
      </div>

      {/* BOTTOM / RIGHT: Physical Examination Answer Sheet on Desk */}
      <form
        onSubmit={submit}
        className="relative z-10 w-full max-w-xl [@media(max-height:540px)]:w-1/2 [@media(max-height:540px)]:flex [@media(max-height:540px)]:flex-col [@media(max-height:540px)]:justify-center exam-paper border border-[#ada38c] shadow-2xl px-4 py-3 sm:px-6 sm:py-5 md:pl-14 md:pr-7"
      >
        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#5c5447] font-mono-tab mb-1.5 sm:mb-2 gap-2">
          <span className="truncate">DELHI PUBLIC SCHOOL · ANSWER SHEET</span>
          <span className="shrink-0">Marks: 01</span>
        </div>

        <label className="block font-hand text-base sm:text-lg text-[#2c343d]">Final Answer:</label>
        <div className="flex items-center gap-2 mt-1">
          <input
            type="text"
            value={answer}
            disabled={status !== 'answering'}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder={question.placeholder}
            autoFocus
            className="flex-1 min-w-0 bg-transparent border-b-2 border-[#23436e] py-1 sm:py-1.5 font-hand text-xl sm:text-2xl md:text-3xl text-[#173968] focus:outline-none placeholder:text-[#8d8576]"
          />
          <button
            type="submit"
            disabled={status !== 'answering' || !answer.trim()}
            className="px-3.5 sm:px-5 py-2 sm:py-2.5 bg-[#1b2226] hover:bg-[#2a3338] disabled:opacity-40 text-[#efe9dc] text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap"
          >
            Submit
          </button>
        </div>

        {/* Helpful Math Symbol Keys for Desktop & Mobile */}
        <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center gap-1.5">
          {['-', '/', ',', '.', '√'].map((sym) => (
            <button
              key={sym}
              type="button"
              disabled={status !== 'answering'}
              onClick={() => insertSymbol(sym)}
              className="px-2.5 py-1 text-xs font-mono-tab bg-[#d8d0bc] hover:bg-[#ccc2ab] border border-[#aba08a] text-[#1c2228] rounded-xs cursor-pointer"
            >
              {sym}
            </button>
          ))}
          <span className="ml-auto text-[10px] sm:text-[11px] text-[#665e50]">
            {status === 'correct'
              ? 'Accepted'
              : status === 'wrong'
              ? question.explanation
              : 'Equivalent fractions & decimals accepted'}
          </span>
        </div>
      </form>
    </div>
  );
};
