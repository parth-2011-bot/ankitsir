import { ExamQuestion } from './types';

export const EXAM_QUESTIONS: ExamQuestion[] = [
  // ---- EXAM 1: Easy Class 10 Questions ----
  {
    id: 'ap_e1',
    difficulty: 1,
    topic: 'Arithmetic Progressions',
    questionText: 'Find the 10th term of the AP:\n2, 7, 12, ...',
    placeholder: 'Type your answer',
    acceptedAnswers: ['47'],
    canonicalDisplay: '47',
    explanation: 'a = 2, d = 5 ⇒ a₁₀ = 2 + 9(5) = 47.',
  },
  {
    id: 'ap_e2',
    difficulty: 1,
    topic: 'Arithmetic Progressions',
    questionText: 'Find the common difference (d) of the AP:\n14, 11, 8, 5, ...',
    placeholder: 'Type your answer',
    acceptedAnswers: ['-3'],
    canonicalDisplay: '-3',
    explanation: 'd = 11 − 14 = −3.',
  },
  {
    id: 'ap_e3',
    difficulty: 1,
    topic: 'Arithmetic Progressions',
    questionText: 'What is the sum of the first 10 natural numbers?\n(1 + 2 + ... + 10)',
    placeholder: 'Type your answer',
    acceptedAnswers: ['55'],
    canonicalDisplay: '55',
    explanation: 'S₁₀ = 10 × 11 / 2 = 55.',
  },
  {
    id: 'quad_e1',
    difficulty: 1,
    topic: 'Quadratic Equations',
    questionText: 'Find the discriminant (D) of:\nx² − 6x + 5 = 0',
    placeholder: 'Type your answer',
    acceptedAnswers: ['16'],
    canonicalDisplay: '16',
    explanation: 'D = b² − 4ac = (−6)² − 4(1)(5) = 36 − 20 = 16.',
  },
  {
    id: 'quad_e2',
    difficulty: 1,
    topic: 'Quadratic Equations',
    questionText: 'Solve for x (write both roots separated by comma):\nx² − 5x + 6 = 0',
    placeholder: 'Two roots, separated by comma',
    acceptedAnswers: ['2,3'],
    canonicalDisplay: '2, 3',
    explanation: '(x − 2)(x − 3) = 0 ⇒ x = 2 or x = 3.',
    unorderedPair: true,
  },
  {
    id: 'trig_e1',
    difficulty: 1,
    topic: 'Trigonometry',
    questionText: 'Evaluate:\nsin 30° + cos 60°',
    placeholder: 'Type number or fraction',
    acceptedAnswers: ['1', '1.0', '2/2'],
    canonicalDisplay: '1',
    explanation: 'sin 30° = 1/2, cos 60° = 1/2 ⇒ 1/2 + 1/2 = 1.',
  },
  {
    id: 'trig_e2',
    difficulty: 1,
    topic: 'Trigonometry',
    questionText: 'Evaluate:\ntan 45° + sin²30° + cos²30°',
    placeholder: 'Type your answer',
    acceptedAnswers: ['2', '2.0'],
    canonicalDisplay: '2',
    explanation: 'tan 45° = 1 and sin²θ + cos²θ = 1 ⇒ 1 + 1 = 2.',
  },
  {
    id: 'trig_e3',
    difficulty: 1,
    topic: 'Trigonometry',
    questionText: 'If sin θ = 1/2 (for acute θ),\nwhat is the value of θ in degrees?',
    placeholder: 'Angle in degrees',
    acceptedAnswers: ['30', '30°', '30deg'],
    canonicalDisplay: '30°',
    explanation: 'sin 30° = 1/2.',
  },

  // ---- EXAM 2: Harder Class 10 Questions ----
  {
    id: 'ap_h1',
    difficulty: 2,
    topic: 'Arithmetic Progressions',
    questionText: 'Which term of the AP 3, 8, 13, 18, ...\nis equal to 78?',
    placeholder: 'Type term number',
    acceptedAnswers: ['16', '16th'],
    canonicalDisplay: '16',
    explanation: '78 = 3 + (n − 1)5 ⇒ 75 = 5(n − 1) ⇒ n = 16.',
  },
  {
    id: 'ap_h2',
    difficulty: 2,
    topic: 'Arithmetic Progressions',
    questionText: 'Find the sum of the first 20 terms of the AP:\n5, 8, 11, 14, ...',
    placeholder: 'Type your answer',
    acceptedAnswers: ['670'],
    canonicalDisplay: '670',
    explanation: 'S₂₀ = (20/2)[2(5) + 19(3)] = 10 × 67 = 670.',
  },
  {
    id: 'quad_h1',
    difficulty: 2,
    topic: 'Quadratic Equations',
    questionText: 'Find k if the equation has equal real roots:\n2x² + kx + 8 = 0  (take positive k)',
    placeholder: 'Type positive value of k',
    acceptedAnswers: ['8', '+8'],
    canonicalDisplay: '8',
    explanation: 'D = k² − 4(2)(8) = 0 ⇒ k² = 64 ⇒ k = 8.',
  },
  {
    id: 'quad_h2',
    difficulty: 2,
    topic: 'Quadratic Equations',
    questionText: 'Find the two roots separated by comma:\n2x² − 7x + 3 = 0',
    placeholder: 'Two roots, separated by comma',
    acceptedAnswers: ['3,0.5', '3,1/2'],
    canonicalDisplay: '3, 1/2',
    explanation: '(2x − 1)(x − 3) = 0 ⇒ x = 1/2 or x = 3.',
    unorderedPair: true,
  },
  {
    id: 'quad_h3',
    difficulty: 2,
    topic: 'Quadratic Equations',
    questionText: 'If α and β are the roots of x² − 5x + 6 = 0,\nfind the value of α² + β².',
    placeholder: 'Type your answer',
    acceptedAnswers: ['13'],
    canonicalDisplay: '13',
    explanation: 'α² + β² = (α + β)² − 2αβ = 25 − 12 = 13.',
  },
  {
    id: 'trig_h1',
    difficulty: 2,
    topic: 'Trigonometry',
    questionText: 'Evaluate:\n2 tan²45° + cos²30° − sin²60°',
    placeholder: 'Type your answer',
    acceptedAnswers: ['2', '2.0'],
    canonicalDisplay: '2',
    explanation: '2(1)² + (√3/2)² − (√3/2)² = 2.',
  },
  {
    id: 'trig_h2',
    difficulty: 2,
    topic: 'Trigonometry',
    questionText: 'If tan θ = 3/4 (for acute θ),\nfind the value of sin θ + cos θ.',
    placeholder: 'Fraction or decimal',
    acceptedAnswers: ['7/5', '1.4', '1.40'],
    canonicalDisplay: '7/5 (or 1.4)',
    explanation: 'sin θ = 3/5, cos θ = 4/5 ⇒ sin θ + cos θ = 7/5 = 1.4.',
  },
  {
    id: 'trig_h3',
    difficulty: 2,
    topic: 'Trigonometry',
    questionText: 'If sec θ = 5/3 (acute θ),\nfind the value of tan θ.',
    placeholder: 'Fraction or decimal',
    acceptedAnswers: ['4/3', '1.33', '1.333'],
    canonicalDisplay: '4/3',
    explanation: 'tan²θ = sec²θ − 1 = 25/9 − 1 = 16/9 ⇒ tan θ = 4/3.',
  },
];

function parseNumericToken(token: string): number | null {
  const clean = token
    .trim()
    .replace(/^[xyθk]\s*=\s*/i, '')
    .replace(/−/g, '-')
    .replace(/°|deg|degrees|st|nd|rd|th/gi, '')
    .replace(/^\+/, '')
    .trim();

  if (!clean) return null;

  // Simple fraction a/b
  if (/^-?\d+(\.\d+)?\s*\/\s*-?\d+(\.\d+)?$/.test(clean)) {
    const [num, den] = clean.split('/').map(Number);
    if (den === 0) return null;
    return num / den;
  }

  // √n or sqrt(n)
  const sqrtMatch = clean.match(/^(-?)(?:sqrt\((\d+(?:\.\d+)?)\)|√(\d+(?:\.\d+)?))$/i);
  if (sqrtMatch) {
    const sign = sqrtMatch[1] === '-' ? -1 : 1;
    const val = Number(sqrtMatch[2] ?? sqrtMatch[3]);
    return sign * Math.sqrt(val);
  }

  if (/^-?\d+(\.\d+)?$/.test(clean)) {
    return Number(clean);
  }

  return null;
}

function normalizeString(s: string): string {
  return s
    .toLowerCase()
    .replace(/−/g, '-')
    .replace(/\band\b|;/g, ',')
    .replace(/\s+/g, '')
    .replace(/^[xyθk]=/, '')
    .replace(/°|deg|degrees/g, '');
}

export function validateExamAnswer(question: ExamQuestion, rawInput: string): boolean {
  const input = rawInput.trim();
  if (!input) return false;

  const normInput = normalizeString(input);

  // Pair validation (roots of quadratic)
  if (question.unorderedPair) {
    const parts = input
      .replace(/\band\b|;|\bor\b/gi, ',')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length !== 2) return false;

    const nums = parts.map(parseNumericToken);
    if (nums.some((n) => n === null)) return false;
    const [a, b] = (nums as number[]).sort((x, y) => x - y);

    return question.acceptedAnswers.some((acc) => {
      const targetParts = acc.split(',').map((p) => parseNumericToken(p));
      if (targetParts.some((n) => n === null)) return false;
      const [ta, tb] = (targetParts as number[]).sort((x, y) => x - y);
      return Math.abs(a - ta) < 0.015 && Math.abs(b - tb) < 0.015;
    });
  }

  // Exact normalized string match
  for (const acc of question.acceptedAnswers) {
    if (normInput === normalizeString(acc)) {
      return true;
    }
  }

  // Numeric equivalence (fractions, decimals, trailing zeroes, 1/2 vs 0.5)
  const userNum = parseNumericToken(input);
  if (userNum !== null) {
    for (const acc of question.acceptedAnswers) {
      const accNum = parseNumericToken(acc);
      if (accNum !== null && Math.abs(userNum - accNum) < 0.015) {
        return true;
      }
    }
  }

  return false;
}

export function pickExamQuestion(difficulty: 1 | 2, excludeId?: string): ExamQuestion {
  const pool = EXAM_QUESTIONS.filter((q) => q.difficulty === difficulty && q.id !== excludeId);
  const src = pool.length > 0 ? pool : EXAM_QUESTIONS.filter((q) => q.difficulty === difficulty);
  return src[Math.floor(Math.random() * src.length)];
}
