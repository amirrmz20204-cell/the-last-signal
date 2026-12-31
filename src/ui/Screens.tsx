import { useState, type CSSProperties } from 'react';
import { useGame } from '../store/gameStore';
import { LEVELS, WORLDS, getLevel, levelKey, rankForTime, worldLevels } from '../game/levels';
import { ACHIEVEMENTS, UPGRADES, upgradeCost } from '../game/achievements';
import type { Quality, UpgradeState } from '../game/types';
import { fa, faTime } from '../utils/format';
import { Icon, Pips, ScreenShell, clickSound, hoverSound } from './common';

const WORLD_GLYPHS = ['◈', '⚙', '✦', '❖'];

function styleVars(vars: Record<string, string | number>): CSSProperties {
  return vars as CSSProperties;
}

// ───────────────────────── World select ─────────────────────────

export function WorldSelectScreen() {
  const progress = useGame((s) => s.progress);
  const records = useGame((s) => s.records);
  const setScreen = useGame((s) => s.setScreen);
  const openLevels = useGame((s) => s.openLevels);

  const worldUnlocked = (w: number) => w === 0 || progress.unlockedLevel >= w * 5;
  const doneInWorld = (w: number) => worldLevels(w).filter((l) => records[l.id]?.completed).length;

  return (
    <ScreenShell
      kicker="نقشه‌ی سفر"
      title="دنیاهای آخرین سیگنال"
      subtitle="چهار دنیا، چهار قانون متفاوت از واقعیت. هر دنیا را کامل کن تا دروازه‌ی دنیای بعدی باز شود."
      onBack={() => setScreen('menu')}
      wide
    >
      <div className="world-grid">
        {WORLDS.map((world, wi) => {
          const unlocked = worldUnlocked(world.id);
          const done = doneInWorld(world.id);
          const completed = done >= 5;
          return (
            <button
              key={world.id}
              className={`world-card ${unlocked ? '' : 'locked'} ${completed ? 'completed' : ''}`}
              style={styleVars({
                '--wc-accent': world.accent,
                '--wc-accent2': world.accent2,
                '--wc-bg': world.bg,
                '--wc-gradient': world.gradient,
              })}
              disabled={!unlocked}
              onClick={() => {
                if (!unlocked) return;
                clickSound();
                openLevels(world.id);
              }}
              onMouseEnter={() => unlocked && hoverSound()}
            >
              <div className="world-card-art">
                <span className="world-card-glyph">{WORLD_GLYPHS[wi]}</span>
                <span className="world-card-index">{fa(`0${wi + 1}`)}</span>
                <div className="world-card-orb" />
                <div className="world-card-grid" />
              </div>
              <div className="world-card-body">
                <div className="world-card-top">
                  <span className="world-card-kicker">دنیای {fa(['اول', 'دوم', 'سوم', 'چهارم'][wi])}</span>
                  <span className="world-card-count">{fa(done)} از ۵ کامل</span>
                </div>
                <h3>{world.name}</h3>
                <p className="world-card-tagline">{world.tagline}</p>
                <p className="world-card-desc">{world.description}</p>
                <div className="world-card-foot">
                  <span className="chip chip-accent">
                    <Icon name="spark" size={14} /> مکانیک: {world.mechanic}
                  </span>
                  <Pips total={5} filled={done} tone={completed ? 'gold' : 'cyan'} />
                </div>
              </div>
              {!unlocked && (
                <div className="world-lock">
                  <span className="world-lock-icon">
                    <Icon name="lock" size={26} />
                  </span>
                  <b>این دنیا هنوز در سکوت است</b>
                  <span>برای باز شدن، دنیای پیشین را کامل کن.</span>
                </div>
              )}
              {completed && (
                <div className="world-complete-badge">
                  <Icon name="trophy" size={15} /> فتح‌شده
                </div>
              )}
            </button>
          );
        })}
      </div>
    </ScreenShell>
  );
}

// ───────────────────────── Level select ─────────────────────────

export function LevelSelectScreen() {
  const worldId = useGame((s) => s.selectedWorld);
  const progress = useGame((s) => s.progress);
  const records = useGame((s) => s.records);
  const openLevels = useGame((s) => s.openLevels);
  const openWorlds = useGame((s) => s.openWorlds);
  const startLevel = useGame((s) => s.startLevel);
  const world = WORLDS[worldId] ?? WORLDS[0];
  const levels = worldLevels(worldId);
  const done = levels.filter((l) => records[l.id]?.completed).length;

  return (
    <ScreenShell
      kicker={`دنیای ${fa(['اول', 'دوم', 'سوم', 'چهارم'][worldId] ?? 'اول')} · ${fa(done)} از ۵ کامل`}
      title={world.name}
      subtitle={`${world.tagline} — ${world.description}`}
      onBack={() => openWorlds()}
      actions={
        <button className="btn btn-small btn-ghost" onClick={() => { clickSound(); openWorlds(); }}>
          <Icon name="world" size={16} /> همه‌ی دنیاها
        </button>
      }
    >
      <div className="level-hero" style={styleVars({ '--wc-accent': world.accent, '--wc-accent2': world.accent2 })}>
        <div className="level-hero-glyph">{WORLD_GLYPHS[worldId]}</div>
        <div className="level-hero-text">
          <span className="chip chip-accent">
            <Icon name="spark" size={14} /> مکانیک ویژه: {world.mechanic}
          </span>
          <p>{world.description}</p>
        </div>
        <div className="level-hero-progress">
          <b>{fa(done)}<small>/۵</small></b>
          <span>مرحله‌ی کامل‌شده</span>
        </div>
      </div>

      <div className="level-list">
        {levels.map((lvl) => {
          const unlocked = lvl.id <= progress.unlockedLevel;
          const rec = records[lvl.id];
          return (
            <button
              key={lvl.id}
              className={`level-card ${unlocked ? '' : 'locked'} ${rec?.completed ? 'done' : ''}`}
              disabled={!unlocked}
              onClick={() => {
                if (!unlocked) return;
                clickSound();
                startLevel(lvl.id);
              }}
              onMouseEnter={() => unlocked && hoverSound()}
              style={styleVars({ '--wc-accent': world.accent, '--wc-accent2': world.accent2 })}
            >
              <div className="level-num">
                <span>مرحله</span>
                <b>{fa(`0${lvl.index + 1}`)}</b>
              </div>
              <div className="level-main">
                <div className="level-title-row">
                  <h3>{lvl.name}</h3>
                  {rec?.completed && rec.bestRank && <span className={`rank-badge rank-${rec.bestRank}`}>{rec.bestRank}</span>}
                </div>
                <p>{lvl.subtitle}</p>
                <div className="level-meta">
                  <span className={`difficulty diff-${lvl.difficulty}`} title="درجه‌ی سختی">
                    سختی
                    <Pips total={5} filled={lvl.difficulty} tone="gold" />
                  </span>
                  <span>
                    <Icon name="energy" size={13} /> {fa(lvl.shards)} انرژی
                  </span>
                  <span>
                    <Icon name="beacon" size={13} /> {fa(lvl.beacons)} نشانگر
                  </span>
                  <span>
                    <Icon name="clock" size={13} /> زمان مطلوب {faTime(lvl.parTime)}
                  </span>
                  {rec?.completed && (
                    <span className="level-best">
                      بهترین: {faTime(rec.bestTime)}
                    </span>
                  )}
                </div>
              </div>
              <div className="level-side">
                {unlocked ? (
                  <span className="level-go">
                    {rec?.completed ? 'بازی دوباره' : 'ورود'}
                    <Icon name="play" size={16} />
                  </span>
                ) : (
                  <span className="level-lock">
                    <Icon name="lock" size={18} />
                    قفل
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </ScreenShell>
  );
}

// ───────────────────────── Upgrades ─────────────────────────

export function UpgradesScreen() {
  const progress = useGame((s) => s.progress);
  const buyUpgrade = useGame((s) => s.buyUpgrade);
  const setScreen = useGame((s) => s.setScreen);
  const [bought, setBought] = useState<string | null>(null);
  const [denied, setDenied] = useState<string | null>(null);

  const buy = (id: keyof UpgradeState) => {
    if (buyUpgrade(id)) {
      setBought(id);
      setDenied(null);
      window.setTimeout(() => setBought(null), 1400);
    } else {
      setDenied(id);
      window.setTimeout(() => setDenied(null), 1400);
    }
  };

  return (
    <ScreenShell
      kicker="کارگاه هسته"
      title="بهبود هسته‌ی سیگنال"
      subtitle="بلورهایی که از انرژی‌های جمع‌شده و مراحل کامل‌شده به دست می‌آوری را خرج کن تا پالس‌هایت قوی‌تر و سفرت امن‌تر شود."
      onBack={() => setScreen('menu')}
      actions={
        <div className="currency-chip" title="بلورهای سیگنال">
          <span className="currency-icon">◆</span>
          <span>{fa(progress.crystals)}</span>
          <small>بلور</small>
        </div>
      }
    >
      <div className="upgrade-grid">
        {UPGRADES.map((u) => {
          const level = progress.upgrades[u.id];
          const maxed = level >= u.max;
          const cost = upgradeCost(u.id, level);
          const affordable = progress.crystals >= cost;
          return (
            <div key={u.id} className={`upgrade-card ${maxed ? 'maxed' : ''} ${bought === u.id ? 'bought' : ''} ${denied === u.id ? 'denied' : ''}`}>
              <div className="upgrade-head">
                <div className="upgrade-icon">{u.icon}</div>
                <div>
                  <h3>{u.title}</h3>
                  <span className="upgrade-level">
                    سطح {fa(level)} از {fa(u.max)}
                  </span>
                </div>
              </div>
              <p className="upgrade-desc">{u.description}</p>
              <div className="upgrade-pips">
                <Pips total={u.max} filled={level} tone="cyan" />
              </div>
              <div className="upgrade-effect">
                <span>اثر فعلی</span>
                <b>{u.effect(level)}</b>
              </div>
              <button
                className={`btn ${maxed ? 'btn-ghost' : affordable ? 'btn-primary' : 'btn-ghost'} upgrade-buy`}
                disabled={maxed || !affordable}
                onClick={() => { clickSound(); buy(u.id); }}
                onMouseEnter={() => !maxed && affordable && hoverSound()}
              >
                {maxed ? (
                  'به بیشترین سطح رسید'
                ) : (
                  <>
                    <span>ارتقا بده</span>
                    <span className="upgrade-cost">
                      <i>◆</i> {fa(cost)}
                    </span>
                  </>
                )}
              </button>
              {denied === u.id && <div className="upgrade-denied">بلور کافی نداری.</div>}
              {bought === u.id && <div className="upgrade-success">هسته با موفقیت ارتقا یافت.</div>}
            </div>
          );
        })}
      </div>
      <p className="screen-note">
        <Icon name="spark" size={15} /> هر انرژی سیگنال ۸ بلور و هر مرحله‌ی کامل‌شده دست‌کم ۴۰ بلور به تو می‌دهد. رتبه‌ی S و عبور بی‌آسیب پاداش بیشتری دارند.
      </p>
    </ScreenShell>
  );
}

// ───────────────────────── Achievements ─────────────────────────

export function AchievementsScreen() {
  const progress = useGame((s) => s.progress);
  const setScreen = useGame((s) => s.setScreen);
  const unlocked = progress.achievements;
  const pct = Math.round((unlocked.length / ACHIEVEMENTS.length) * 100);

  return (
    <ScreenShell
      kicker="خاطرات سفر"
      title="دستاوردها"
      subtitle="هر نشان، رویدادی از سفر تو در این شهر خاموش است."
      onBack={() => setScreen('menu')}
      actions={
        <div className="currency-chip">
          <span className="currency-icon">✦</span>
          <span>{fa(unlocked.length)}</span>
          <small>از {fa(ACHIEVEMENTS.length)}</small>
        </div>
      }
    >
      <div className="progress-bar-wrap">
        <div className="progress-bar-label">
          <span>پیشرفت دستاوردها</span>
          <b>{fa(pct)}٪</b>
        </div>
        <div className="progress-bar">
          <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="achievement-grid">
        {ACHIEVEMENTS.map((a) => {
          const on = unlocked.includes(a.id);
          return (
            <div key={a.id} className={`achievement-card ${on ? 'unlocked' : 'locked'}`}>
              <div className="achievement-icon">{on ? a.icon : '؟'}</div>
              <div className="achievement-text">
                <h3>{!on && a.hidden ? 'دستاورد پنهان' : a.title}</h3>
                <p>{!on && a.hidden ? 'برای آشکار شدن، سفر را تا انتها ادامه بده.' : a.description}</p>
              </div>
              <div className="achievement-state">{on ? 'باز شد' : <Icon name="lock" size={16} />}</div>
            </div>
          );
        })}
      </div>
    </ScreenShell>
  );
}

// ───────────────────────── Settings ─────────────────────────

const QUALITY_OPTIONS: Array<{ id: Quality; title: string; desc: string; tag: string }> = [
  { id: 'high', title: 'کیفیت بالا', desc: 'سایه‌های دقیق، بلوم کامل، ذرات بیشتر و رزولوشن کامل صفحه.', tag: 'سینمایی' },
  { id: 'medium', title: 'کیفیت متوسط', desc: 'تعادل میان زیبایی و سرعت؛ مناسب بیشتر لپ‌تاپ‌ها و موبایل‌های قوی.', tag: 'پیشنهادی' },
  { id: 'low', title: 'کیفیت پایین', desc: 'بدون سایه و بلوم، با رزولوشن سبک‌تر برای دستگاه‌های ضعیف‌تر.', tag: 'سریع' },
];

function SliderRow({
  label,
  value,
  onChange,
  hint,
  icon,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
  icon?: string;
}) {
  return (
    <label className="setting-row">
      <div className="setting-row-head">
        <span className="setting-label">
          {icon && <Icon name={icon} size={17} />}
          {label}
        </span>
        <span className="setting-value">{fa(Math.round(value * 100))}٪</span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        dir="ltr"
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <span className="setting-hint">{hint}</span>}
    </label>
  );
}

export function SettingsScreen() {
  const settings = useGame((s) => s.settings);
  const update = useGame((s) => s.updateSettings);
  const setQuality = useGame((s) => s.setQuality);
  const closeSettings = useGame((s) => s.closeSettings);
  const resetProgress = useGame((s) => s.resetProgress);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  return (
    <ScreenShell
      kicker="اتاق کنترل"
      title="تنظیمات"
      subtitle="نمای بازی، صداها و حس کنترل را با دستگاه خود هماهنگ کن."
      onBack={closeSettings}
    >
      <section className="settings-section">
        <h3 className="settings-heading">
          <Icon name="spark" size={17} /> نمایش و گرافیک
        </h3>
        <div className="quality-grid">
          {QUALITY_OPTIONS.map((q) => (
            <button
              key={q.id}
              className={`quality-card ${settings.quality === q.id ? 'active' : ''}`}
              onClick={() => { clickSound(); setQuality(q.id); }}
            >
              <span className="quality-tag">{q.tag}</span>
              <b>{q.title}</b>
              <p>{q.desc}</p>
            </button>
          ))}
        </div>
        <p className="screen-note small">تغییر کیفیت بلافاصله اعمال می‌شود. اگر تصویر کند شد، کیفیت را پایین‌تر بیاور.</p>
      </section>

      <section className="settings-section">
        <h3 className="settings-heading">
          <Icon name="sound" size={17} /> صدا
        </h3>
        <div className="settings-two-col">
          <SliderRow label="صدای کل" value={settings.master} onChange={(v) => update({ master: v })} icon="sound" />
          <SliderRow label="موسیقی محیطی" value={settings.music} onChange={(v) => update({ music: v })} />
          <SliderRow label="جلوه‌های صوتی" value={settings.sfx} onChange={(v) => { update({ sfx: v }); }} />
        </div>
        <button className="btn btn-small btn-ghost" onClick={() => { clickSound(); void import('../game/engine/AudioEngine').then((m) => m.audio.sfxPulse()); }}>
          <Icon name="spark" size={15} /> آزمایش صدای پالس
        </button>
      </section>

      <section className="settings-section">
        <h3 className="settings-heading">
          <Icon name="settings" size={17} /> کنترل و دسترسی
        </h3>
        <div className="settings-two-col">
          <SliderRow label="حساسیت دوربین" value={(settings.sensitivity - 0.4) / 1.6} onChange={(v) => update({ sensitivity: 0.4 + v * 1.6 })} hint="سرعت چرخش دوربین با ماوس یا لمس" />
          <div className="setting-toggles">
            <label className="toggle-row">
              <span>
                <b>لرزش قرمز آسیب</b>
                <small>نمایش هشدار روی صفحه هنگام از دست دادن سپر</small>
              </span>
              <input type="checkbox" checked={settings.damageFlash} onChange={(e) => { clickSound(); update({ damageFlash: e.target.checked }); }} />
            </label>
            <label className="toggle-row">
              <span>
                <b>راهنمای داخل بازی</b>
                <small>نمایش راهنمای کلیدها در آغاز مرحله</small>
              </span>
              <input type="checkbox" checked={settings.showHints} onChange={(e) => { clickSound(); update({ showHints: e.target.checked }); }} />
            </label>
          </div>
        </div>
      </section>

      <section className="settings-section danger-section">
        <h3 className="settings-heading">
          <Icon name="reset" size={17} /> داده‌های ذخیره‌شده
        </h3>
        <p className="screen-note small">
          پیشرفت، بلورها، ارتقاها و دستاوردها به‌صورت خودکار در حافظه‌ی مرورگر (IndexedDB) ذخیره می‌شوند.
        </p>
        {!confirmReset ? (
          <button className="btn btn-small btn-danger" onClick={() => { clickSound(); setConfirmReset(true); setResetDone(false); }}>
            <Icon name="reset" size={16} /> پاک کردن همه‌ی پیشرفت‌ها
          </button>
        ) : (
          <div className="reset-confirm">
            <span>مطمئنی؟ همه‌ی مراحل بازشده و ارتقاها پاک می‌شوند.</span>
            <button
              className="btn btn-small btn-danger"
              onClick={async () => {
                clickSound();
                await resetProgress();
                setConfirmReset(false);
                setResetDone(true);
              }}
            >
              بله، پاک کن
            </button>
            <button className="btn btn-small btn-ghost" onClick={() => { clickSound(); setConfirmReset(false); }}>
              انصراف
            </button>
          </div>
        )}
        {resetDone && <div className="reset-done">پیشرفت پاک شد. سفری تازه در انتظار توست.</div>}
      </section>
    </ScreenShell>
  );
}

// ───────────────────────── Tutorial ─────────────────────────

export function TutorialScreen() {
  const setScreen = useGame((s) => s.setScreen);
  return (
    <ScreenShell
      kicker="راهنمای بازمانده"
      title="چگونه زنده بمانی و سیگنال را دنبال کنی"
      subtitle="شهر خالی است، اما پر از چیزهایی که دیده نمی‌شوند. این چند قانون را به خاطر بسپار."
      onBack={() => setScreen('menu')}
    >
      <div className="tutorial-grid">
        <article className="tutorial-card">
          <span className="tutorial-num">۰۱</span>
          <h3>حرکت و دوربین</h3>
          <p>با کلیدهای <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> حرکت کن، با <kbd>Space</kbd> بپر و با ماوس دوربین را بچرخان. روی موبایل از جوی‌استیک و کشیدن انگشت روی صفحه استفاده کن.</p>
          <div className="tutorial-keys">
            <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>حرکت</span><kbd>Space</kbd><span>پرش</span>
          </div>
        </article>
        <article className="tutorial-card">
          <span className="tutorial-num">۰۲</span>
          <h3>هسته‌ی سیگنال</h3>
          <p>با <kbd>Q</kbd> یا دکمه‌ی پالس، موج انرژی را رها کن. موج هرچه به آن برسد آشکار می‌کند: پل‌های نامرئی، نشانگرهای پنهان و انرژی‌های گمشده. اما این آشکارسازی چند ثانیه بیشتر دوام ندارد.</p>
          <div className="tutorial-keys">
            <kbd>Q</kbd><span>پالس سیگنال</span>
            <span className="tutorial-chip">هزینه: ۲۲ انرژی</span>
          </div>
        </article>
        <article className="tutorial-card">
          <span className="tutorial-num">۰۳</span>
          <h3>نشانگرها را به ترتیب بیدار کن</h3>
          <p>روی هر نشانگر یک شماره است. با <kbd>E</kbd> یا دکمه‌ی تعامل آن را فعال کن؛ اما نشانگرها باید به ترتیب ۱، ۲، ۳ و… روشن شوند. اگر اشتباه کنی، هسته جریمه می‌شود.</p>
          <div className="tutorial-keys">
            <kbd>E</kbd><span>تعامل</span>
            <span className="tutorial-chip">ترتیب: ۱ ← ۲ ← ۳</span>
          </div>
        </article>
        <article className="tutorial-card">
          <span className="tutorial-num">۰۴</span>
          <h3>هدف هر مرحله</h3>
          <p>همه‌ی انرژی‌های لازم را جمع کن و همه‌ی نشانگرها را بیدار کن تا دروازه‌ی خروج باز شود. سپس به دروازه برو و <kbd>E</kbd> را بزن.</p>
          <div className="tutorial-legend">
            <span><i className="leg-shard">◆</i> انرژی سیگنال</span>
            <span><i className="leg-beacon">⌁</i> نشانگر</span>
            <span><i className="leg-gate">⌂</i> دروازه‌ی خروج</span>
          </div>
        </article>
        <article className="tutorial-card">
          <span className="tutorial-num">۰۵</span>
          <h3>سپرها و خطرها</h3>
          <p>سه سپر داری. افتادن در خلأ یا ایستادن روی دریچه‌های بخار و پلاسما یک سپر کم می‌کند. اگر سپرها تمام شوند، سیگنال قطع می‌شود. با ارتقای «سپر سیگنال» سپر بیشتری بگیر.</p>
          <div className="tutorial-keys">
            <span className="tutorial-chip">سپرها: ⬢ ⬢ ⬢</span>
            <span className="tutorial-chip warn">از دریچه‌های درخشان فاصله بگیر</span>
          </div>
        </article>
        <article className="tutorial-card">
          <span className="tutorial-num">۰۶</span>
          <h3>توقف و ادامه</h3>
          <p>با <kbd>Esc</kbd> بازی را متوقف کن. پیشرفت تو خودکار ذخیره می‌شود و می‌توانی بعداً از منوی اصلی ادامه دهی.</p>
          <div className="tutorial-keys">
            <kbd>Esc</kbd><span>توقف</span>
            <span className="tutorial-chip">ذخیره‌ی خودکار</span>
          </div>
        </article>
      </div>
      <div className="tutorial-foot">
        <button className="btn btn-primary" onClick={() => { clickSound(); setScreen('menu'); }}>
          متوجه شدم، بازگشت به منو
        </button>
      </div>
    </ScreenShell>
  );
}

export { LEVELS, getLevel, levelKey, rankForTime };
