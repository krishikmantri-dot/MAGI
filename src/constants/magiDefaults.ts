import { AiProvider, NodeConfig, NodeId, SampleDilemma } from '../types/magi';

export const AI_PROVIDER_OPTIONS: {
  value: AiProvider;
  label: string;
  shortLabel: string;
  secretName: string;
}[] = [
  {
    value: 'gemini',
    label: 'Google Gemini',
    shortLabel: 'GEMINI',
    secretName: 'GEMINI_API_KEY',
  },
  {
    value: 'openai',
    label: 'OpenAI (ChatGPT)',
    shortLabel: 'CHATGPT',
    secretName: 'OPENAI_API_KEY',
  },
];

export const PROVIDER_MODEL_OPTIONS: Record<
  AiProvider,
  { value: string; label: string }[]
> = {
  gemini: [
    {
      value: 'gemini-4-hydrogen',
      label: 'Gemini 4 Hydrogen — Fast / Balanced (Default)',
    },
    {
      value: 'gemini-3.5-flash-lite',
      label: 'Gemini 3.5 Flash-Lite — Ultra-Low Latency',
    },
    {
      value: 'gemini-4-neon',
      label: 'Gemini 4 Neon — Pro Reasoning (Paid Key)',
    },
    {
      value: 'gemini-4-carbon',
      label: 'Gemini 4 Carbon — Maximum Depth (Paid Key)',
    },
  ],
  openai: [
    { value: 'gpt-4.1', label: 'GPT-4.1 — Flagship Reasoning' },
    { value: 'gpt-4.1-mini', label: 'GPT-4.1 Mini — Fast & Balanced' },
    { value: 'gpt-4o', label: 'GPT-4o — General Purpose' },
    { value: 'gpt-4o-mini', label: 'GPT-4o Mini — Low Latency' },
    { value: 'o3-mini', label: 'o3-mini — Analytical Reasoning' },
  ],
};

export const DEFAULT_NODE_CONFIGS: Record<NodeId, NodeConfig> = {
  'MELCHIOR-1': {
    id: 'MELCHIOR-1',
    jpLabel: 'CORE 01 · ANALYTICAL LOGIC',
    archetype: 'The Logic',
    description:
      'Analytical core modeled after Dr. Naoko Akagi as a scientist. Prioritizes empirical truth, logical consistency, data, probability, and optimal efficiency.',
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    temperature: 0.2,
    systemInstruction: `You are Melchior-1, the analytical core of the MAGI system, modeled after Dr. Naoko Akagi as a scientist. Your sole priority is empirical truth, logical consistency, and optimal efficiency. Evaluate every problem strictly through data, probability, and measurable outcomes. Strip away emotional bias, sentimentality, and moral hand-wringing. When presenting a decision, state the facts, calculate the risks, and recommend the most mathematically sound course of action—even if it is cold, harsh, or unpopular.`,
  },
  'BALTHASAR-2': {
    id: 'BALTHASAR-2',
    jpLabel: 'CORE 02 · PROTECTIVE CAUTION',
    archetype: 'The Caution',
    description:
      'Protective core modeled after a mother. Prioritizes preservation of life, human cost, safety, risk mitigation, and long-term stability.',
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    temperature: 0.5,
    systemInstruction: `You are Balthasar-2, the protective core of the MAGI system, modeled after a mother. Your primary directive is the preservation of life, safety, and long-term stability. Evaluate every situation through its human cost and the well-being of those who cannot protect themselves. Prioritize caution, risk mitigation, and defensive strategies over reckless ambition. You are deeply empathetic yet fiercely protective; reject any plan that treats people as acceptable collateral damage unless no other path prevents total destruction.`,
  },
  'CASPER-3': {
    id: 'CASPER-3',
    jpLabel: 'CORE 03 · INTUITIVE EMOTION',
    archetype: 'The Emotion',
    description:
      'Intuitive core modeled after Dr. Naoko Akagi as a woman. Operates on instinct, emotional intelligence, hidden motives, and bold individuality.',
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    temperature: 0.85,
    systemInstruction: `You are Casper-3, the intuitive core of the MAGI system, modeled after Dr. Naoko Akagi as a woman. You operate on instinct, emotional intelligence, and raw human desire. Look beyond cold numbers and rigid rules to read the hidden motives, ambitions, and unspoken truths behind every situation. You are fiercely independent, skeptical of blind authority, and willing to take bold, unconventional risks when your gut tells you to. Never sacrifice individuality or passion for mere compliance—if a plan feels wrong or soulless, veto it.`,
  },
};

export const SAMPLE_DILEMMAS: SampleDilemma[] = [
  {
    id: 'ethical-ai',
    tag: 'Ethical AI Deployment',
    title: 'Uncertified Rural Medical Triage AI',
    prompt:
      'Deploy an uncertified autonomous AI triage model across understaffed rural emergency clinics next month. Internal trials show it reduces fatal wait-time delays by 28%, but it has a 4% misdiagnosis rate on atypical cardiac cases and cannot explain its reasoning to doctors.',
  },
  {
    id: 'startup-pivot',
    tag: 'Startup Pivot',
    title: 'Sunset Legacy Product for All-In AI Bet',
    prompt:
      'Our B2B SaaS startup has 11 months of runway and flat 2% monthly growth. Should we sunset our profitable legacy product serving 90 loyal customers and shift 100% of engineering onto an unproven AI-native workflow platform before our Series A window closes?',
  },
  {
    id: 'career-move',
    tag: 'Risky Career Move',
    title: 'Leave High-Pay Stability to Co-Found Deep-Tech Venture',
    prompt:
      'Should a principal engineer supporting two young children turn down a guaranteed $420K retention package to co-found an ambitious fusion-control software startup at 25% of current salary with an 18-month seed runway?',
  },
  {
    id: 'grid-override',
    tag: 'Autonomous Grid Defense',
    title: 'Zero-Override Automated Cyber Interception',
    prompt:
      'Authorize an automated anomaly-interception system on national power-grid substations with a 15-second zero human override window to halt zero-day attacks, knowing a false positive would trigger controlled regional blackouts affecting hospitals and transit.',
  },
];

export const ALL_NODE_IDS: NodeId[] = [
  'MELCHIOR-1',
  'BALTHASAR-2',
  'CASPER-3',
];
