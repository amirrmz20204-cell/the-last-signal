/**
 * Unified desktop / touch input: keyboard movement, pointer-lock camera,
 * touch look-drag, and queued one-shot actions (jump, pulse, interact).
 */
export class Input {
  private canvas: HTMLCanvasElement | null = null;
  private keys = new Set<string>();
  private enabled = false;
  private jumpQueued = false;
  private pulseQueued = false;
  private interactQueued = false;
  private lookDX = 0;
  private lookDY = 0;
  private touchMove = { x: 0, y: 0 };
  private dragging: number | null = null;
  private lastDrag = { x: 0, y: 0 };
  private ignoreLockLoss = false;
  private listeners: Array<() => void> = [];

  onEscape: (() => void) | null = null;
  onLockLost: (() => void) | null = null;
  onAnyGesture: (() => void) | null = null;

  attach(canvas: HTMLCanvasElement) {
    this.detach();
    this.canvas = canvas;
    const on = <K extends keyof WindowEventMap>(target: Window | Document | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn as EventListener, opts);
      this.listeners.push(() => target.removeEventListener(type, fn as EventListener));
    };

    on(window, 'keydown', (e) => {
      if (!this.enabled) return;
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(code);
      if (code === 'Space') this.jumpQueued = true;
      if (code === 'KeyE') this.interactQueued = true;
      if (code === 'KeyQ') this.pulseQueued = true;
      if (code === 'Escape') this.onEscape?.();
      this.onAnyGesture?.();
    });
    on(window, 'keyup', (e) => {
      this.keys.delete(e.code);
    });
    on(window, 'blur', () => {
      this.keys.clear();
      this.touchMove.x = 0;
      this.touchMove.y = 0;
    });

    on(canvas, 'pointerdown', (e) => {
      this.onAnyGesture?.();
      if (!this.enabled) return;
      if (e.pointerType === 'mouse') {
        if (document.pointerLockElement !== canvas) {
          this.requestPointerLock();
        }
        return;
      }
      // Touch drag anywhere on the 3D viewport rotates the camera.
      if (this.dragging === null) {
        this.dragging = e.pointerId;
        this.lastDrag.x = e.clientX;
        this.lastDrag.y = e.clientY;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
    });
    on(canvas, 'pointermove', (e) => {
      if (e.pointerType === 'mouse') return;
      if (this.dragging === e.pointerId) {
        this.lookDX += (e.clientX - this.lastDrag.x) * 1.35;
        this.lookDY += (e.clientY - this.lastDrag.y) * 1.35;
        this.lastDrag.x = e.clientX;
        this.lastDrag.y = e.clientY;
      }
    });
    const endDrag = (e: PointerEvent) => {
      if (this.dragging === e.pointerId) this.dragging = null;
    };
    on(canvas, 'pointerup', endDrag);
    on(canvas, 'pointercancel', endDrag);
    on(canvas, 'contextmenu', (e) => e.preventDefault());

    on(document, 'mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === canvas) {
        this.lookDX += e.movementX;
        this.lookDY += e.movementY;
      }
    });
    const onLockChange = () => {
      if (document.pointerLockElement !== canvas) {
        if (this.ignoreLockLoss) {
          this.ignoreLockLoss = false;
          return;
        }
        if (this.enabled) this.onLockLost?.();
      }
    };
    document.addEventListener('pointerlockchange', onLockChange);
    this.listeners.push(() => document.removeEventListener('pointerlockchange', onLockChange));
  }

  detach() {
    this.listeners.forEach((off) => off());
    this.listeners = [];
    this.canvas = null;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.touchMove.x = 0;
      this.touchMove.y = 0;
      this.jumpQueued = false;
      this.pulseQueued = false;
      this.interactQueued = false;
      this.lookDX = 0;
      this.lookDY = 0;
      this.dragging = null;
    }
  }

  requestPointerLock() {
    const c = this.canvas;
    if (!c) return;
    if (typeof navigator !== 'undefined' && /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent)) return;
    try {
      const res = c.requestPointerLock() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') res.catch(() => undefined);
    } catch {
      /* pointer lock unavailable: mouse-look gracefully unavailable on desktop drag, game still playable */
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      this.ignoreLockLoss = true;
      try {
        document.exitPointerLock();
      } catch {
        /* ignore */
      }
    }
  }

  get pointerLocked() {
    return !!this.canvas && document.pointerLockElement === this.canvas;
  }

  queueJump() {
    this.jumpQueued = true;
  }
  queuePulse() {
    this.pulseQueued = true;
  }
  queueInteract() {
    this.interactQueued = true;
  }
  consumeJump() {
    const v = this.jumpQueued;
    this.jumpQueued = false;
    return v;
  }
  consumePulse() {
    const v = this.pulseQueued;
    this.pulseQueued = false;
    return v;
  }
  consumeInteract() {
    const v = this.interactQueued;
    this.interactQueued = false;
    return v;
  }

  setTouchMove(x: number, y: number) {
    this.touchMove.x = x;
    this.touchMove.y = y;
  }

  getMove(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    x += this.touchMove.x;
    y += this.touchMove.y;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  consumeLook(): { dx: number; dy: number } {
    const dx = this.lookDX;
    const dy = this.lookDY;
    this.lookDX = 0;
    this.lookDY = 0;
    return { dx, dy };
  }

  isSprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }
}
