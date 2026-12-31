import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useGame } from '../store/gameStore';
import { WORLDS, getLevel } from '../game/levels';
import { game } from '../game/engine/Game';
import { fa, faTime } from '../utils/format';
import { Icon } from './common';

function useIsTouch() {
  const [touch, setTouch] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
  });
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const fn = () => setTouch(mq.matches || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024));
    mq.addEventListener?.('change', fn);
    window.addEventListener('resize', fn);
    return () => {
      mq.removeEventListener?.('change', fn);
      window.removeEventListener('resize', fn);
    };
  }, []);
  return touch;
}

function Joystick() {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const updateFrom = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = r.width * 0.34;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setPos({ x: dx, y: dy });
    game.input.setTouchMove(dx / max, -dy / max);
  };

  const end = (e: ReactPointerEvent) => {
    if (pointerId.current !== e.pointerId) return;
    pointerId.current = null;
    setPos({ x: 0, y: 0 });
    game.input.setTouchMove(0, 0);
  };

  useEffect(() => {
    return () => {
      game.input.setTouchMove(0, 0);
    };
  }, []);

  return (
    <div
      className="joystick"
      ref={baseRef}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        pointerId.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        updateFrom(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerId.current !== e.pointerId) return;
        e.preventDefault();
        updateFrom(e.clientX, e.clientY);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div className="joystick-ring" />
      <div className="joystick-knob" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
        <span />
      </div>
      <div className="joystick-arrows" aria-hidden="true">
        <i>▲</i><i>▼</i><i>◀</i><i>▶</i>
      </div>
    </div>
  );
}

function MobileControls({ hasPrompt }: { hasPrompt: boolean }) {
  const press = (fn: () => void) => (e: ReactPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };
  return (
    <div className="mobile-controls">
      <div className="mobile-joystick-wrap">
        <Joystick />
      </div>
      <div className="mobile-actions">
        <button className={`mbtn mbtn-interact ${hasPrompt ? 'ready' : ''}`} onPointerDown={press(() => game.input.queueInteract())} aria-label="تعامل">
          <Icon name="beacon" size={20} />
          <span>تعامل</span>
        </button>
        <button className="mbtn mbtn-jump" onPointerDown={press(() => game.input.queueJump())} aria-label="پرش">
          <span className="mbtn-arrow">↑</span>
          <span>پرش</span>
        </button>
        <button className="mbtn mbtn-pulse" onPointerDown={press(() => game.input.queuePulse())} aria-label="پالس سیگنال">
          <span className="pulse-glyph">◉</span>
          <span>پالس</span>
        </button>
      </div>
    </div>
  );
}

export function Hud() {
  const hud = useGame((s) => s.hud);
  const activeLevel = useGame((s) => s.activeLevel);
  const settings = useGame((s) => s.settings);
  const loading = useGame((s) => s.loading);
  const touch = useIsTouch();

  const [showMsg, setShowMsg] = useState(false);
  const [introOn, setIntroOn] = useState(false);

  const levelId = activeLevel ?? 0;
  const def = getLevel(levelId);
  const world = WORLDS[def.world];

  useEffect(() => {
    if (!hud.messageId) return;
    setShowMsg(true);
    const t = window.setTimeout(() => setShowMsg(false), 3400);
    return () => window.clearTimeout(t);
  }, [hud.messageId]);

  useEffect(() => {
    if (!hud.introAt) return;
    setIntroOn(true);
    const t = window.setTimeout(() => setIntroOn(false), 5600);
    return () => window.clearTimeout(t);
  }, [hud.introAt]);

  if (loading) return null;

  const energyPct = Math.max(0, Math.min(100, (hud.energy / Math.max(1, hud.maxEnergy)) * 100));
  const shardsDone = Math.min(hud.objective.shards, hud.objective.shardsNeeded);
  const shardsPct = Math.min(100, (shardsDone / Math.max(1, hud.objective.shardsNeeded)) * 100);
  const beaconsDone = Math.min(hud.objective.beacons, hud.objective.beaconsNeeded);
  const beaconsPct = Math.min(100, (beaconsDone / Math.max(1, hud.objective.beaconsNeeded)) * 100);
  const canPulse = hud.pulseCooldown <= 0 && hud.energy >= 22;

  return (
    <div className={`hud ${touch ? 'is-touch' : ''}`} dir="rtl">
      {/* Damage flash */}
      {hud.damagedAt > 0 && settings.damageFlash && <div key={hud.damagedAt} className="damage-vignette" />}

      {/* Top HUD */}
      <div className="hud-top">
        <section className="mission-card">
          <div className="mission-kicker">
            <span className="mission-world-dot" style={{ background: world.accent, boxShadow: `0 0 12px ${world.accent}` }} />
            دنیای {fa(['اول', 'دوم', 'سوم', 'چهارم'][def.world])} · {world.name} · مرحله {fa(def.index + 1)}
          </div>
          <h2 className="mission-title">{def.name}</h2>
          <div className="objective-row">
            <div className="objective-icon"><Icon name="energy" size={17} /></div>
            <div className="objective-main">
              <div className="objective-line">
                <span>انرژی سیگنال</span>
                <b className={shardsDone >= hud.objective.shardsNeeded ? 'done' : ''}>{fa(shardsDone)} / {fa(hud.objective.shardsNeeded)}</b>
              </div>
              <div className="mini-bar"><i style={{ width: `${shardsPct}%` }} /></div>
            </div>
          </div>
          <div className="objective-row">
            <div className="objective-icon"><Icon name="beacon" size={17} /></div>
            <div className="objective-main">
              <div className="objective-line">
                <span>نشانگرهای سیگنال <small>(به ترتیب)</small></span>
                <b className={beaconsDone >= hud.objective.beaconsNeeded ? 'done' : ''}>{fa(beaconsDone)} / {fa(hud.objective.beaconsNeeded)}</b>
              </div>
              <div className="beacon-order">
                {Array.from({ length: hud.objective.beaconsNeeded }).map((_, i) => {
                  const order = i + 1;
                  const done = order <= beaconsDone;
                  const next = !done && order === hud.objective.nextBeacon;
                  return (
                    <span key={order} className={`order-pip ${done ? 'done' : ''} ${next ? 'next' : ''}`}>
                      {fa(order)}
                    </span>
                  );
                })}
                <div className="mini-bar grow"><i style={{ width: `${beaconsPct}%` }} /></div>
              </div>
            </div>
          </div>
          <div className={`objective-row gate-row ${hud.objective.gateOpen ? 'open' : ''}`}>
            <div className="objective-icon"><Icon name="gate" size={17} /></div>
            <div className="objective-main">
              <div className="objective-line">
                <span>دروازه‌ی خروج</span>
                <b>{hud.objective.gateOpen ? 'باز است — به سوی نور برو' : 'قفل است'}</b>
              </div>
            </div>
          </div>
        </section>

        <section className="status-cluster">
          <div className="shield-card" title="سپرهای سیگنال">
            <div className="shield-label">سپر سیگنال</div>
            <div className="shield-pips">
              {Array.from({ length: hud.maxCharges }).map((_, i) => (
                <span key={i} className={`shield-pip ${i < hud.charges ? 'on' : 'off'}`}>
                  <Icon name="shield" size={18} />
                </span>
              ))}
            </div>
          </div>
          <div className="timer-chip">
            <Icon name="clock" size={16} />
            <b>{faTime(hud.time)}</b>
          </div>
        </section>
      </div>

      {/* Cinematic level intro */}
      {introOn && (
        <div key={hud.introAt} className="level-intro">
          <div className="intro-kicker">
            <span className="kicker-line" />
            دنیای {fa(['اول', 'دوم', 'سوم', 'چهارم'][def.world])} · {world.name} — مرحله {fa(def.index + 1)}
          </div>
          <h1>{def.name}</h1>
          <p className="intro-sub">{def.subtitle}</p>
          <p className="intro-story">{def.story}</p>
        </div>
      )}

      {/* Center message */}
      {showMsg && hud.message && (
        <div key={hud.messageId} className={`game-message tone-${hud.messageTone}`}>
          {hud.message}
        </div>
      )}

      {/* Interaction prompt */}
      {hud.prompt && !introOn && (
        <div className="interact-prompt">
          <span className="interact-key"><kbd>E</kbd></span>
          <span>{hud.prompt}</span>
        </div>
      )}

      {/* Signal Core panel */}
      <div className="core-wrap">
        <button
          className={`core-panel ${hud.pulseActive ? 'pulsing' : ''} ${canPulse ? 'ready' : ''}`}
          onClick={() => game.input.queuePulse()}
          title="پالس سیگنال"
        >
          <div className="core-head">
            <span className="core-title">
              <span className="core-orb" />
              هسته‌ی سیگنال
            </span>
            <span className="core-values">
              <b>{fa(hud.energy)}</b>
              <small> / {fa(hud.maxEnergy)}</small>
            </span>
          </div>
          <div className="core-bar">
            <div className="core-bar-fill" style={{ width: `${energyPct}%` }} />
            <div className="core-bar-threshold" />
          </div>
          <div className="core-foot">
            {hud.pulseActive ? (
              <span className="core-state active">
                <i /> پوشش پالس: {fa(Math.max(0, Math.ceil(hud.pulseRemaining)))} ثانیه
              </span>
            ) : canPulse ? (
              <span className="core-state ready">
                <i /> آماده‌ی انتشار
              </span>
            ) : (
              <span className="core-state charging">
                <i /> در حال شارژ…
              </span>
            )}
            <span className="core-key">
              <kbd>Q</kbd> پالس سیگنال
            </span>
          </div>
        </button>
      </div>

      {/* Desktop hints */}
      {!touch && settings.showHints && (
        <div className="control-hints">
          <div className="hint-row">
            <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>حرکت</span>
            <kbd>Space</kbd><span>پرش</span>
            <kbd>E</kbd><span>تعامل</span>
            <kbd>Esc</kbd><span>توقف</span>
          </div>
          <div className="hint-tip">
            <span className="hint-dot" /> پل‌های نامرئی و نشانگرهای پنهان فقط با پالس سیگنال دیده می‌شوند.
          </div>
        </div>
      )}
      {!touch && !settings.showHints && (
        <div className="control-hints compact">
          <div className="hint-row"><kbd>Q</kbd><span>پالس</span><kbd>E</kbd><span>تعامل</span></div>
        </div>
      )}

      {touch && <MobileControls hasPrompt={!!hud.prompt} />}
    </div>
  );
}
