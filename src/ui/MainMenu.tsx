import { useMemo } from 'react';
import { useGame } from '../store/gameStore';
import { LEVELS, WORLDS } from '../game/levels';
import { ACHIEVEMENTS } from '../game/achievements';
import { fa, faTime } from '../utils/format';
import { BrandMark, Icon, clickSound, hoverSound } from './common';

export function MainMenu() {
  const progress = useGame((s) => s.progress);
  const startGame = useGame((s) => s.startGame);
  const startLevel = useGame((s) => s.startLevel);
  const setScreen = useGame((s) => s.setScreen);
  const openWorlds = useGame((s) => s.openWorlds);

  const hasSave = progress.levelsCompleted > 0 || progress.lastLevel > 0;
  const lastLevel = useMemo(() => LEVELS[Math.min(LEVELS.length - 1, progress.lastLevel)], [progress.lastLevel]);
  const lastWorld = WORLDS[lastLevel.world];
  const totalShards = progress.totalShards;

  const go = (fn: () => void) => () => {
    clickSound();
    fn();
  };

  return (
    <div className="menu-overlay">
      <div className="menu-shade" />
      <div className="menu-scanlines" />
      <div className="menu-corner menu-corner-tl" />
      <div className="menu-corner menu-corner-br" />

      <header className="menu-top">
        <div className="brand">
          <BrandMark size={38} />
          <div className="brand-text">
            <span className="brand-en">THE LAST SIGNAL</span>
            <span className="brand-fa">آخرین سیگنال</span>
          </div>
        </div>
        <div className="menu-top-right">
          <span className="live-dot" />
          <span>سیگنال فعال است · سال ۲۱۸۹</span>
        </div>
      </header>

      <main className="menu-content">
        <div className="menu-kicker">
          <span className="kicker-line" />
          <span>یک تجربه‌ی سینمایی سه‌بعدی</span>
        </div>

        <h1 className="menu-title" aria-label="THE LAST SIGNAL">
          <span className="title-en">THE LAST</span>
          <span className="title-en title-en-2">SIGNAL</span>
        </h1>
        <div className="menu-title-fa">آخرین سیگنال</div>

        <p className="menu-lead">
          هفت سال است که شهر ساکت است. امشب، هسته‌ی سیگنال در دستان تو روشن شد؛
          <br />
          پالس را رها کن تا دنیایی را ببینی که همیشه آنجا بوده، اما کسی نگاهش نکرده است.
        </p>

        <nav className="menu-nav" aria-label="منوی اصلی">
          {hasSave ? (
            <>
              <button className="btn btn-primary menu-primary" onClick={go(() => startGame())} onMouseEnter={hoverSound}>
                <span className="btn-icon-left">
                  <Icon name="continue" size={22} />
                </span>
                <span className="btn-stack">
                  <span className="btn-label">ادامه‌ی سفر</span>
                  <span className="btn-sub">
                    {lastWorld.name} · {lastLevel.name}
                  </span>
                </span>
              </button>
              <button className="btn btn-ghost menu-secondary" onClick={go(() => startLevel(0))} onMouseEnter={hoverSound}>
                <Icon name="play" size={18} />
                <span>شروع دوباره از نخستین نشانه</span>
              </button>
            </>
          ) : (
            <button className="btn btn-primary menu-primary" onClick={go(() => startLevel(0))} onMouseEnter={hoverSound}>
              <span className="btn-icon-left">
                <Icon name="play" size={22} />
              </span>
              <span className="btn-stack">
                <span className="btn-label">شروع سفر</span>
                <span className="btn-sub">از محله‌ی خاموش · مرحله‌ی نخستین نشانه</span>
              </span>
            </button>
          )}

          <div className="menu-grid">
            <button className="btn btn-tile" onClick={go(openWorlds)} onMouseEnter={hoverSound}>
              <Icon name="world" size={21} />
              <span>انتخاب دنیا</span>
              <small>{fa(WORLDS.length)} دنیا · {fa(LEVELS.length)} مرحله</small>
            </button>
            <button className="btn btn-tile" onClick={go(() => setScreen('upgrades'))} onMouseEnter={hoverSound}>
              <Icon name="upgrade" size={21} />
              <span>بهبود هسته</span>
              <small>بلورهای تو: {fa(progress.crystals)}</small>
            </button>
            <button className="btn btn-tile" onClick={go(() => setScreen('achievements'))} onMouseEnter={hoverSound}>
              <Icon name="trophy" size={21} />
              <span>دستاوردها</span>
              <small>{fa(progress.achievements.length)} از {fa(ACHIEVEMENTS.length)}</small>
            </button>
            <button className="btn btn-tile" onClick={go(() => setScreen('tutorial'))} onMouseEnter={hoverSound}>
              <Icon name="book" size={21} />
              <span>آموزش</span>
              <small>کنترل‌ها و هسته‌ی سیگنال</small>
            </button>
          </div>

          <button className="btn btn-text menu-settings" onClick={go(() => setScreen('settings'))} onMouseEnter={hoverSound}>
            <Icon name="settings" size={18} />
            <span>تنظیمات</span>
          </button>
        </nav>

        <div className="menu-stats">
          <div className="menu-stat">
            <b>{fa(progress.levelsCompleted)}</b>
            <span>مرحله‌ی کامل‌شده</span>
          </div>
          <i />
          <div className="menu-stat">
            <b>{fa(totalShards)}</b>
            <span>انرژی سیگنال</span>
          </div>
          <i />
          <div className="menu-stat">
            <b>{progress.fastestClear > 0 ? faTime(progress.fastestClear) : '—'}</b>
            <span>سریع‌ترین عبور</span>
          </div>
        </div>
      </main>

      <footer className="menu-footer">
        <span>
          <Icon name="sound" size={15} /> بهترین تجربه با هدفون
        </span>
        <span className="menu-footer-mid">WASD برای حرکت · Q برای پالس · E برای تعامل</span>
        <span>نسخه‌ی ۱٫۰</span>
      </footer>
    </div>
  );
}
