import { useEffect } from 'react';
import { useGame } from '../store/gameStore';
import { WORLDS, getLevel } from '../game/levels';
import { ACHIEVEMENTS } from '../game/achievements';
import { fa, faTime } from '../utils/format';
import { BrandMark, Icon, clickSound, hoverSound } from './common';
import { game } from '../game/engine/Game';

export function BootOverlay() {
  return (
    <div className="boot-overlay">
      <div className="boot-rings">
        <span /><span /><span />
        <div className="boot-core"><BrandMark size={70} /></div>
      </div>
      <div className="boot-title">THE LAST SIGNAL</div>
      <div className="boot-fa">آخرین سیگنال</div>
      <div className="boot-status">در حال بازیابی سیگنال…</div>
      <div className="boot-bar"><i /></div>
    </div>
  );
}

export function LoadingOverlay() {
  const activeLevel = useGame((s) => s.activeLevel);
  const def = getLevel(activeLevel ?? 0);
  const world = WORLDS[def.world];
  return (
    <div className="loading-overlay">
      <div className="loading-inner">
        <div className="loading-rings">
          <span /><span /><span />
          <div className="loading-core" />
        </div>
        <div className="loading-kicker">همگام‌سازی با سیگنال</div>
        <h2>{def.name}</h2>
        <p>دنیای {fa(['اول', 'دوم', 'سوم', 'چهارم'][def.world])} · {world.name}</p>
        <div className="loading-bar"><i /></div>
        <span className="loading-tip">
          {def.hiddenCount > 0 ? 'پل‌های نامرئی در انتظار پالس تو هستند…' : 'سکوهای متحرک را با ریتم حرکتشان بشناس…'}
        </span>
      </div>
    </div>
  );
}

export function PauseOverlay() {
  const activeLevel = useGame((s) => s.activeLevel);
  const resume = useGame((s) => s.resume);
  const restart = useGame((s) => s.restartLevel);
  const exit = useGame((s) => s.exitToMenu);
  const openSettings = useGame((s) => s.openSettings);
  const def = getLevel(activeLevel ?? 0);
  const world = WORLDS[def.world];

  const act = (fn: () => void) => () => {
    clickSound();
    fn();
  };

  return (
    <div className="pause-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget) { clickSound(); resume(); } }}>
      <div className="pause-panel">
        <div className="pause-kicker">
          <span className="kicker-line" />
          سیگنال موقتاً قطع شد
        </div>
        <h2 className="pause-title">توقف موقت</h2>
        <p className="pause-sub">
          دنیای {fa(['اول', 'دوم', 'سوم', 'چهارم'][def.world])} · {world.name} — {def.name}
        </p>

        <div className="pause-reminder">
          <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> حرکت</span>
          <span><kbd>Q</kbd> پالس سیگنال</span>
          <span><kbd>E</kbd> تعامل</span>
          <span><kbd>Esc</kbd> ادامه</span>
        </div>

        <div className="pause-actions">
          <button
            className="btn btn-primary"
            onClick={() => {
              clickSound();
              game.requestPointerLock();
              resume();
            }}
            onMouseEnter={hoverSound}
          >
            <Icon name="play" size={19} /> ادامه‌ی بازی
          </button>
          <button className="btn btn-ghost" onClick={act(restart)} onMouseEnter={hoverSound}>
            <Icon name="reset" size={18} /> شروع مجدد مرحله
          </button>
          <button className="btn btn-ghost" onClick={act(openSettings)} onMouseEnter={hoverSound}>
            <Icon name="settings" size={18} /> تنظیمات
          </button>
          <button className="btn btn-ghost btn-quiet" onClick={act(exit)} onMouseEnter={hoverSound}>
            خروج به منوی اصلی
          </button>
        </div>
        <p className="pause-note">پیشرفت تو تا این لحظه ذخیره شده است.</p>
      </div>
    </div>
  );
}

const RANK_TITLES: Record<string, string> = {
  S: 'بی‌عیب',
  A: 'درخشان',
  B: 'پایدار',
  C: 'گذر',
};

export function VictoryOverlay() {
  const result = useGame((s) => s.result);
  const nextLevel = useGame((s) => s.nextLevel);
  const restart = useGame((s) => s.restartLevel);
  const exit = useGame((s) => s.exitToMenu);
  if (!result) return null;
  const def = getLevel(result.levelId);
  const world = WORLDS[def.world];
  const next = getLevel(Math.min(19, result.levelId + 1));
  const nextWorld = WORLDS[next.world];
  const newAch = ACHIEVEMENTS.filter((a) => result.unlockedAchievements.includes(a.id));

  const act = (fn: () => void) => () => {
    clickSound();
    fn();
  };

  return (
    <div className="result-overlay victory">
      <div className="result-panel">
        <div className="result-glow" />
        <div className="result-kicker">
          <span className="kicker-line" />
          {result.isFinal ? 'پایان سفر · سیگنال کامل شد' : 'سیگنال با موفقیت دریافت شد'}
        </div>
        <h2 className="result-title">{result.isFinal ? 'آخرین سیگنال' : 'مرحله کامل شد'}</h2>
        <p className="result-sub">
          دنیای {fa(['اول', 'دوم', 'سوم', 'چهارم'][def.world])} · {world.name} — {def.name}
        </p>

        <div className="result-rank-row">
          <div className={`result-rank rank-${result.rank}`}>
            <span>{result.rank}</span>
            <small>رتبه</small>
            <div className="rank-ring" />
            <div className="rank-ring ring-2" />
          </div>
          <div className="result-story">
            <div className="result-rank-title">
              <b>رتبه‌ی {RANK_TITLES[result.rank]}</b>
              {result.newRecord && <span className="chip chip-gold"><Icon name="spark" size={13} /> رکورد تازه</span>}
              {result.noDamage && <span className="chip chip-accent"><Icon name="shield" size={13} /> بی‌آسیب</span>}
            </div>
            <p>{result.story}</p>
            {result.isFinal && (
              <p className="result-ending">
                هسته در دستانت آرام می‌گیرد. سیگنال دیگر از جایی دور نمی‌آید؛ از همان‌جاست که ایستاده‌ای.
                شهر برای اولین بار پس از هفت سال، نفس می‌کشد. تو تنها نبودی.
              </p>
            )}
          </div>
        </div>

        <div className="result-stats">
          <div className="result-stat">
            <span>زمان</span>
            <b>{faTime(result.time)}</b>
          </div>
          <div className="result-stat">
            <span>انرژی سیگنال</span>
            <b>{fa(result.shards)}</b>
          </div>
          <div className="result-stat">
            <span>نشانگرها</span>
            <b>{fa(result.beacons)} / {fa(def.beacons)}</b>
          </div>
          <div className="result-stat gold">
            <span>بلور پاداش</span>
            <b>◆ {fa(result.crystalsEarned)}</b>
          </div>
        </div>

        {newAch.length > 0 && (
          <div className="result-achievements">
            <span className="result-ach-label">دستاوردهای تازه:</span>
            {newAch.map((a) => (
              <span key={a.id} className="result-ach">
                <i>{a.icon}</i> {a.title}
              </span>
            ))}
          </div>
        )}

        <div className="result-actions">
          {!result.isFinal ? (
            <button className="btn btn-primary result-primary" onClick={act(nextLevel)} onMouseEnter={hoverSound}>
              <span className="btn-stack">
                <span className="btn-label">مرحله‌ی بعد</span>
                <span className="btn-sub">
                  {nextWorld.name} · {next.name}
                </span>
              </span>
              <span className="btn-icon-left"><Icon name="play" size={20} /></span>
            </button>
          ) : (
            <button className="btn btn-primary result-primary" onClick={act(exit)} onMouseEnter={hoverSound}>
              <span className="btn-label">پایان سفر و بازگشت به منو</span>
              <span className="btn-icon-left"><Icon name="spark" size={20} /></span>
            </button>
          )}
          <button className="btn btn-ghost" onClick={act(restart)} onMouseEnter={hoverSound}>
            <Icon name="reset" size={17} /> تلاش دوباره
          </button>
          {!result.isFinal && (
            <button className="btn btn-ghost" onClick={act(exit)} onMouseEnter={hoverSound}>
              منوی اصلی
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function GameOverOverlay() {
  const failure = useGame((s) => s.failure);
  const activeLevel = useGame((s) => s.activeLevel);
  const restart = useGame((s) => s.restartLevel);
  const exit = useGame((s) => s.exitToMenu);
  if (!failure) return null;
  const def = getLevel(activeLevel ?? 0);
  const act = (fn: () => void) => () => {
    clickSound();
    fn();
  };
  return (
    <div className="result-overlay gameover">
      <div className="result-panel">
        <div className="result-glow danger" />
        <div className="result-kicker danger">
          <span className="kicker-line" />
          اتصال با هسته قطع شد
        </div>
        <h2 className="result-title">سیگنال قطع شد</h2>
        <p className="result-sub">{def.name} — همه‌ی سپرهای سیگنال از بین رفت</p>
        <p className="gameover-reason">{failure.reason}. اما شهر هنوز منتظر توست؛ هسته دوباره شارژ می‌شود.</p>
        <div className="result-stats">
          <div className="result-stat">
            <span>زمان مقاومت</span>
            <b>{faTime(failure.time)}</b>
          </div>
          <div className="result-stat">
            <span>مرحله</span>
            <b>{fa(def.index + 1)} از ۵</b>
          </div>
        </div>
        <div className="result-actions">
          <button className="btn btn-primary result-primary" onClick={act(restart)} onMouseEnter={hoverSound}>
            <span className="btn-label">تلاش دوباره</span>
            <span className="btn-icon-left"><Icon name="reset" size={20} /></span>
          </button>
          <button className="btn btn-ghost" onClick={act(exit)} onMouseEnter={hoverSound}>
            منوی اصلی
          </button>
        </div>
      </div>
    </div>
  );
}

export function AchievementToast() {
  const toast = useGame((s) => s.toast);
  const clearToast = useGame((s) => s.clearToast);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => clearToast(), 4800);
    return () => window.clearTimeout(t);
  }, [toast, clearToast]);
  if (!toast) return null;
  const def = ACHIEVEMENTS.find((a) => a.id === toast.id);
  if (!def) return null;
  return (
    <button key={toast.nonce} className="achievement-toast" onClick={clearToast}>
      <span className="toast-icon">{def.icon}</span>
      <span className="toast-text">
        <small>دستاورد تازه</small>
        <b>{def.title}</b>
        <span>{def.description}</span>
      </span>
    </button>
  );
}
