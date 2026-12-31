export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  hidden?: boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_pulse', title: 'نخستین پالس', description: 'برای اولین بار هسته‌ی سیگنال را فعال کن.', icon: '◉' },
  { id: 'first_light', title: 'نخستین نور', description: 'مرحله‌ی نخستین نشانه را کامل کن.', icon: '✦' },
  { id: 'collector', title: 'گردآورنده‌ی انرژی', description: 'در مجموع ۲۵ قطعه انرژی جمع کن.', icon: '◆' },
  { id: 'resonator', title: 'هم‌آهنگ با شهر', description: 'در مجموع ۳۰ نشانگر سیگنال را فعال کن.', icon: '⌁' },
  { id: 'silent_world', title: 'شاهد خاموش', description: 'همه‌ی مراحل محله‌ی خاموش را کامل کن.', icon: '▣' },
  { id: 'industry', title: 'چرخ‌های ایستاده', description: 'همه‌ی مراحل صنعت فراموش‌شده را کامل کن.', icon: '⚙' },
  { id: 'underground', title: 'کودک نئون', description: 'همه‌ی مراحل زیرزمین نئون را کامل کن.', icon: '✧' },
  { id: 'untouched', title: 'بی‌آسیب', description: 'یک مرحله را بدون از دست دادن هیچ سپری کامل کن.', icon: '⬢' },
  { id: 'perfect', title: 'کمال مطلق', description: 'یک مرحله را با رتبه‌ی S کامل کن.', icon: '★' },
  { id: 'pulse_master', title: 'استاد پالس', description: 'در مجموع ۱۰۰ پالس سیگنال رها کن.', icon: '◎' },
  { id: 'signal_found', title: 'آخرین سیگنال', description: 'سفر را به پایان برسان و منبع سیگنال را پیدا کن.', icon: '❖', hidden: true },
];

export const UPGRADES = [
  {
    id: 'capacity' as const,
    title: 'ظرفیت هسته',
    description: 'حداکثر انرژی هسته‌ی سیگنال را افزایش می‌دهد تا پالس‌های بیشتری بزنی.',
    icon: '⬡',
    baseCost: 60,
    step: 30,
    max: 4,
    effect: (lvl: number) => `حداکثر انرژی: ${100 + lvl * 25}`,
  },
  {
    id: 'radius' as const,
    title: 'دامنه‌ی پالس',
    description: 'موج انرژی دورتر می‌رود و پل‌ها و نشانگرهای بیشتری را در یک پالس آشکار می‌کند.',
    icon: '◌',
    baseCost: 75,
    step: 35,
    max: 4,
    effect: (lvl: number) => `شعاع پالس: ${32 + lvl * 5} متر`,
  },
  {
    id: 'recharge' as const,
    title: 'شارژ سریع',
    description: 'انرژی هسته سریع‌تر بازسازی می‌شود تا میان پالس‌ها منتظر نمانی.',
    icon: 'ϟ',
    baseCost: 55,
    step: 30,
    max: 4,
    effect: (lvl: number) => `سرعت شارژ: ${100 + lvl * 20}٪`,
  },
  {
    id: 'shield' as const,
    title: 'سپر سیگنال',
    description: 'یک سپر محافظ اضافه می‌کند. با سقوط در خلأ یا برخورد با خطر، یک سپر کم می‌شود.',
    icon: '⬢',
    baseCost: 90,
    step: 50,
    max: 2,
    effect: (lvl: number) => `تعداد سپرها: ${3 + lvl}`,
  },
];

export function upgradeCost(id: (typeof UPGRADES)[number]['id'], currentLevel: number): number {
  const def = UPGRADES.find((u) => u.id === id)!;
  return def.baseCost + def.step * currentLevel;
}
