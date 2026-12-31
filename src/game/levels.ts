import type { LevelDef, WorldDef } from './types';

export const WORLDS: WorldDef[] = [
  {
    id: 0,
    name: 'محله‌ی خاموش',
    englishName: 'THE SILENT DISTRICT',
    tagline: 'شهری که نفسش را حبس کرده است',
    description:
      'برج‌های شیشه‌ای در مه سپیده‌دم ایستاده‌اند و هیچ چراغی در پنجره‌ها نیست. نخستین نشانه‌ها از میان همین سکوت می‌گذرند.',
    accent: '#42f5e6',
    accent2: '#f1b56b',
    bg: '#06131d',
    gradient: 'linear-gradient(135deg,#0a2433 0%,#06101a 55%,#1a1820 100%)',
    motif: 'st',
    mechanic: 'پل‌های پنهان',
  },
  {
    id: 1,
    name: 'صنعت فراموش‌شده',
    englishName: 'THE FORGOTTEN INDUSTRY',
    tagline: 'ماشین‌هایی که هنوز کار می‌کنند',
    description:
      'کوره‌ها خاموش‌اند، اما خطوط تولید بی‌انسان هنوز می‌چرخند. سکوهای متحرک و بخار سوزان، مسیر را ناپایدار می‌کنند.',
    accent: '#ffb057',
    accent2: '#ff5e3a',
    bg: '#1a0c08',
    gradient: 'linear-gradient(135deg,#2a1408 0%,#120907 55%,#25110b 100%)',
    motif: 'in',
    mechanic: 'سکوهای متحرک',
  },
  {
    id: 2,
    name: 'زیرزمین نئون',
    englishName: 'THE NEON UNDERGROUND',
    tagline: 'در اعماق شهر، نور دروغ نمی‌گوید',
    description:
      'در دل غارهای شهری، نئون‌ها هنوز تبلیغ می‌کنند و آینه‌ها هزار نسخه از تو می‌سازند. پالس را در تاریکی نگه دار.',
    accent: '#ff4fd8',
    accent2: '#7a6bff',
    bg: '#120720',
    gradient: 'linear-gradient(135deg,#230b3d 0%,#090514 55%,#1b0a2e 100%)',
    motif: 'ne',
    mechanic: 'آینه‌ها و پرتوها',
  },
  {
    id: 3,
    name: 'آخرین انتقال',
    englishName: 'THE FINAL TRANSMISSION',
    tagline: 'آنجا که سیگنال به منبع می‌رسد',
    description:
      'فراتر از مدار شهر، سازه‌هایی میان ستاره‌ها شناورند. همه‌ی آنچه آموختی، اینجا به یک تصمیم تبدیل می‌شود.',
    accent: '#ffd27a',
    accent2: '#b06bff',
    bg: '#130b20',
    gradient: 'linear-gradient(135deg,#2a1540 0%,#0a0714 55%,#3a1a1f 100%)',
    motif: 'fi',
    mechanic: 'همه‌چیز، در یک پالس',
  },
];

const rawLevels: Array<
  Omit<LevelDef, 'id' | 'world' | 'index' | 'seed' | 'tone'> & { tone?: LevelDef['tone'] }
> = [
  // ───────────── WORLD 1 · THE SILENT DISTRICT ─────────────
  {
    name: 'نخستین نشانه',
    subtitle: 'مه، خیابان خالی، و ردّی از نور',
    story:
      'هفت سال است که هیچ پیامی از شهر نرسیده. امشب هسته‌ی سیگنال روشن شد. پالس را رها کن تا ببینی چه چیزهایی تمام این مدت کنار تو ایستاده بودند.',
    nodes: 6, shards: 3, beacons: 2, hiddenCount: 1, movingCount: 0, jumpCount: 1, hazardCount: 0,
    revealWindow: 16, timeLimit: 0, parTime: 95, difficulty: 1,
  },
  {
    name: 'خیابان‌های بی‌صدا',
    subtitle: 'ویترین‌هایی که کسی را به یاد ندارند',
    story:
      'چراغ‌های خیابان یک‌درمیان چشمک می‌زنند؛ انگار کسی هنوز آن‌ها را می‌شمارد. ردّ سیگنال از میان کوچه‌های معلق می‌گذرد.',
    nodes: 7, shards: 3, beacons: 2, hiddenCount: 2, movingCount: 0, jumpCount: 1, hazardCount: 0,
    revealWindow: 15, timeLimit: 0, parTime: 105, difficulty: 1,
  },
  {
    name: 'برج ساعت ایستاده',
    subtitle: 'عقربه‌ها روی ۰۳:۱۷ مانده‌اند',
    story:
      'همه‌ی ساعت‌های شهر یک لحظه ایستاده‌اند. آن لحظه، همان زمانی است که سیگنال برای اولین بار شنیده شد.',
    nodes: 8, shards: 4, beacons: 2, hiddenCount: 2, movingCount: 0, jumpCount: 2, hazardCount: 0,
    revealWindow: 14, timeLimit: 0, parTime: 115, difficulty: 2,
  },
  {
    name: 'زیرگذر شیشه‌ای',
    subtitle: 'انعکاس‌هایی که از تو جلوتر می‌روند',
    story:
      'زیرگذر پوشیده از شیشه است. هر بار که پالس می‌زنی، سایه‌ات چند قدم جلوتر ظاهر می‌شود و منتظر می‌ماند.',
    nodes: 9, shards: 4, beacons: 3, hiddenCount: 3, movingCount: 0, jumpCount: 2, hazardCount: 1,
    revealWindow: 13, timeLimit: 0, parTime: 125, difficulty: 2,
  },
  {
    name: 'میدان آخرین نفس',
    subtitle: 'جایی که سکوت می‌شکند',
    story:
      'در مرکز میدان، جایی که هیچ پرنده‌ای نیست، هوا می‌لرزد. آخرین نشانگر این محله، دروازه‌ی صنعت را نشان می‌دهد.',
    nodes: 10, shards: 5, beacons: 3, hiddenCount: 3, movingCount: 0, jumpCount: 2, hazardCount: 1,
    revealWindow: 13, timeLimit: 0, parTime: 135, difficulty: 2,
  },

  // ───────────── WORLD 2 · THE FORGOTTEN INDUSTRY ─────────────
  {
    name: 'کوره‌های سرد',
    subtitle: 'خاکستر، آهن، و گرمای دروغین',
    story:
      'آسمان اینجا از دود پر است، اما کوره‌ها سردند. سکوهایی که با پالس پیدا می‌شوند، تو را به خط تولید اصلی می‌رسانند.',
    nodes: 7, shards: 3, beacons: 2, hiddenCount: 1, movingCount: 1, jumpCount: 1, hazardCount: 1,
    revealWindow: 13, timeLimit: 0, parTime: 110, difficulty: 2,
  },
  {
    name: 'خط تولید شماره صفر',
    subtitle: 'محصولی که هرگز ساخته نشد',
    story:
      'نوار نقاله‌ها خالی می‌چرخند. در انتهای خط، محفظه‌ای هست که روی آن نوشته‌اند: «برای انسان بعدی».',
    nodes: 8, shards: 4, beacons: 2, hiddenCount: 2, movingCount: 2, jumpCount: 1, hazardCount: 1,
    revealWindow: 12, timeLimit: 0, parTime: 125, difficulty: 3,
  },
  {
    name: 'پالایشگاه سرخ',
    subtitle: 'رودی از فلز مذاب',
    story:
      'در زیر پالایشگاه، فلز مذاب آرام حرکت می‌کند. پالس، پل‌هایی را نشان می‌دهد که گرمایشان هنوز از بین نرفته است.',
    nodes: 9, shards: 4, beacons: 3, hiddenCount: 2, movingCount: 2, jumpCount: 2, hazardCount: 2,
    revealWindow: 12, timeLimit: 0, parTime: 135, difficulty: 3,
  },
  {
    name: 'پل‌های زنگ‌زده',
    subtitle: 'هر قدم، یک تصمیم',
    story:
      'پل‌های قدیمی در باد تاب می‌خورند. سکوی متحرک را با ریتم حرکتش بشناس و پیش از محو شدن پل پنهان، عبور کن.',
    nodes: 10, shards: 5, beacons: 3, hiddenCount: 2, movingCount: 3, jumpCount: 2, hazardCount: 2,
    revealWindow: 11, timeLimit: 0, parTime: 150, difficulty: 3,
  },
  {
    name: 'قلب دیگ بخار',
    subtitle: 'آخرین موتور شهر',
    story:
      'دیگ اصلی هنوز می‌تپد. سیگنال از اینجا به اعماق می‌رود؛ جایی که نور نئون، تاریکی را پنهان می‌کند.',
    nodes: 11, shards: 5, beacons: 4, hiddenCount: 3, movingCount: 3, jumpCount: 2, hazardCount: 2,
    revealWindow: 11, timeLimit: 0, parTime: 165, difficulty: 4,
  },

  // ───────────── WORLD 3 · THE NEON UNDERGROUND ─────────────
  {
    name: 'ورودی ممنوعه',
    subtitle: 'نئون‌ها هنوز تبلیغ می‌کنند',
    story:
      'تابلوی نئون می‌گوید: «فردا تعطیل است.» فردایی که هرگز نیامد. به زیر شهر خوش آمدی.',
    nodes: 8, shards: 4, beacons: 2, hiddenCount: 2, movingCount: 1, jumpCount: 1, hazardCount: 1,
    revealWindow: 12, timeLimit: 0, parTime: 120, difficulty: 3,
  },
  {
    name: 'بازار سایه‌ها',
    subtitle: 'چیزی که با نور خرید و فروش می‌شود',
    story:
      'در این بازار، کالاها در سایه پنهان‌اند و فقط با پالس قیمت پیدا می‌کنند. نشانگرها را به ترتیب بیدار کن.',
    nodes: 9, shards: 4, beacons: 3, hiddenCount: 2, movingCount: 2, jumpCount: 2, hazardCount: 2,
    revealWindow: 11, timeLimit: 0, parTime: 135, difficulty: 3,
  },
  {
    name: 'ایستگاه متروک',
    subtitle: 'آخرین قطار هرگز نرسید',
    story:
      'تخته‌ی اعلانات می‌گوید قطار بعدی در راه است. ریل‌ها در تاریکی معلق‌اند و تنها پالس می‌داند آن‌ها کجا هستند.',
    nodes: 10, shards: 5, beacons: 3, hiddenCount: 3, movingCount: 2, jumpCount: 2, hazardCount: 2,
    revealWindow: 11, timeLimit: 0, parTime: 150, difficulty: 4,
  },
  {
    name: 'کاخ آینه‌ها',
    subtitle: 'هزار تو، یک انتخاب',
    story:
      'هر آینه نسخه‌ای از تو را نشان می‌دهد که راه دیگری رفته است. هیچ‌کدام برنمی‌گردند. سیگنال می‌گوید: «به سمت من بیا.»',
    nodes: 11, shards: 5, beacons: 4, hiddenCount: 3, movingCount: 3, jumpCount: 2, hazardCount: 2,
    revealWindow: 10, timeLimit: 0, parTime: 165, difficulty: 4,
  },
  {
    name: 'تالار پالس',
    subtitle: 'جایی که نور شکل می‌گیرد',
    story:
      'این تالار قلب ضربان شهر است. هر پالس تو، پاسخی است که از دیوارها برمی‌گردد. بالاخره می‌فهمی سیگنال از کجا می‌آید.',
    nodes: 12, shards: 6, beacons: 4, hiddenCount: 3, movingCount: 3, jumpCount: 3, hazardCount: 2,
    revealWindow: 10, timeLimit: 0, parTime: 180, difficulty: 4,
  },

  // ───────────── WORLD 4 · THE FINAL TRANSMISSION ─────────────
  {
    name: 'دروازه‌ی سپیده',
    subtitle: 'جایی که مدار شهر تمام می‌شود',
    story:
      'از جوّ شهر بیرون می‌زنی. ستاره‌ها نزدیک‌اند و سازه‌ها روی هیچ‌چیز تکیه ندارند. اینجا، سیگنال از آنِ یک نفر است.',
    nodes: 9, shards: 4, beacons: 3, hiddenCount: 2, movingCount: 2, jumpCount: 2, hazardCount: 1,
    revealWindow: 11, timeLimit: 0, parTime: 140, difficulty: 4,
  },
  {
    name: 'هزارتوی نشانه‌ها',
    subtitle: 'هر ستون، یک خاطره',
    story:
      'ستون‌ها خاطرات کسانی را نگه داشته‌اند که رفتند. نشانگرها را به ترتیب درست بیدار کن تا راه از میان خاطرات باز شود.',
    nodes: 10, shards: 5, beacons: 3, hiddenCount: 3, movingCount: 2, jumpCount: 2, hazardCount: 2,
    revealWindow: 10, timeLimit: 0, parTime: 155, difficulty: 4,
  },
  {
    name: 'مدار شکسته',
    subtitle: 'تعادل میان دو پرتگاه',
    story:
      'مدار شهر در اینجا شکسته است. سکوها میان نور و خلأ تاب می‌خورند. تعادل را از دست نده.',
    nodes: 11, shards: 5, beacons: 4, hiddenCount: 3, movingCount: 3, jumpCount: 3, hazardCount: 2,
    revealWindow: 10, timeLimit: 0, parTime: 175, difficulty: 5,
  },
  {
    name: 'اتاق فرمان',
    subtitle: 'کسی اینجا منتظر تو بود',
    story:
      'صندلی خالی است و صفحه‌نمایش هنوز روشن. پیام روی آن می‌درخشد: «اگر این را می‌خوانی، یعنی تنها نبودی.»',
    nodes: 12, shards: 6, beacons: 4, hiddenCount: 3, movingCount: 3, jumpCount: 3, hazardCount: 3,
    revealWindow: 9, timeLimit: 0, parTime: 190, difficulty: 5,
  },
  {
    name: 'آخرین سیگنال',
    subtitle: 'منبع همه‌چیز، بالاخره رو در رو',
    story:
      'به قلب فرستنده رسیده‌ای. تمام نشانه‌ها به یک نقطه ختم می‌شوند: تو. پالس آخر را رها کن و پاسخ را بشنو.',
    nodes: 13, shards: 6, beacons: 4, hiddenCount: 3, movingCount: 3, jumpCount: 3, hazardCount: 3,
    revealWindow: 9, timeLimit: 0, parTime: 210, difficulty: 5,
  },
];

export const LEVELS: LevelDef[] = rawLevels.map((lvl, i) => {
  const world = Math.floor(i / 5) as LevelDef['world'];
  const tone: LevelDef['tone'] = ['cyan', 'amber', 'violet', 'crimson'][world] as LevelDef['tone'];
  return {
    ...lvl,
    id: i,
    world,
    index: i % 5,
    seed: 7919 + i * 104729,
    tone: lvl.tone ?? tone,
  };
});

export const LEVELS_PER_WORLD = 5;
export const TOTAL_LEVELS = LEVELS.length;

export function getLevel(id: number): LevelDef {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, id))];
}

export function levelKey(world: number, index: number): number {
  return world * LEVELS_PER_WORLD + index;
}

export function worldLevels(world: number): LevelDef[] {
  return LEVELS.filter((l) => l.world === world);
}

export function rankForTime(time: number, par: number, noDamage: boolean): 'S' | 'A' | 'B' | 'C' {
  const ratio = time / par;
  if (ratio <= 1.05 && noDamage) return 'S';
  if (ratio <= 1.3) return 'A';
  if (ratio <= 1.75) return 'B';
  return 'C';
}
