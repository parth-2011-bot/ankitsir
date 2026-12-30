export interface InputActions {
  onInteract: () => void;
  onToggleCrouch: () => void;
  onDropTiffin: () => void;
  onOpenManual: () => void;
  onEscape: () => void;
  onUnlockAudio: () => void;
  onPointerLockChange: (locked: boolean) => void;
  canAcceptGameplayInput: () => boolean;
  isActiveLookAllowed: () => boolean;
  isPlaying: () => boolean;
}

export interface LookDelta {
  yaw: number;
  pitch: number;
}

export interface MoveAxis {
  x: number;
  y: number;
  magnitude: number;
}

const JOY_DEADZONE = 0.14;
const PITCH_LIMIT = 1.28;

/**
 * Bottom-up, zero-GC input controller unifying:
 * - Keyboard (WASD / Arrows / Shift / C / E / G / M / Esc) with repeat & blur safety
 * - Pointer-Lock FPS mouse look (frame-accumulated, spike-filtered, 1:1 zero-lag response)
 * - Mouse drag-look fallback (pointer-captured so dragging never drops or flicks)
 * - Mobile virtual joystick & swipe look (multi-touch isolated, deadzoned, micro-smoothed)
 */
export class PlayerInputController {
  private canvas: HTMLCanvasElement;
  private actions: InputActions;

  // Keyboard state
  private keys = new Set<string>();

  // Pointer lock / drag look state
  private pointerLocked = false;
  private lockEngagedAt = 0;
  private lockWarpChecks = 0;
  private dragPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;

  // Pending raw look deltas accumulated between frames
  private rawMouseX = 0;
  private rawMouseY = 0;
  private rawTouchX = 0;
  private rawTouchY = 0;

  // Micro-smoothing state ONLY for capacitive touch jitter (desktop mouse stays razor-sharp 1:1)
  private smoothTouchX = 0;
  private smoothTouchY = 0;

  // Mobile movement joystick + sprint
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprinting = false;

  // Reusable return objects (zero per-frame allocations)
  private readonly _lookOut: LookDelta = { yaw: 0, pitch: 0 };
  private readonly _moveOut: MoveAxis = { x: 0, y: 0, magnitude: 0 };

  // Bound DOM listeners
  private onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
  private onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
  private onMouseMoveBound = (e: MouseEvent) => this.handleMouseMove(e);
  private onPointerDownBound = (e: PointerEvent) => this.handleCanvasPointerDown(e);
  private onPointerMoveBound = (e: PointerEvent) => this.handleCanvasPointerMove(e);
  private onPointerUpBound = (e: PointerEvent) => this.handleCanvasPointerUp(e);
  private onPointerLockChangeBound = () => this.handlePointerLockChange();
  private onWindowBlurBound = () => this.clearAllState();
  private onVisibilityChangeBound = () => {
    if (document.hidden) this.clearAllState();
  };

  constructor(canvas: HTMLCanvasElement, actions: InputActions) {
    this.canvas = canvas;
    this.actions = actions;
    this.attach();
  }

  private attach(): void {
    window.addEventListener('keydown', this.onKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound, { passive: true });
    window.addEventListener('blur', this.onWindowBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);

    this.canvas.addEventListener('pointerdown', this.onPointerDownBound);
    this.canvas.addEventListener('pointermove', this.onPointerMoveBound);
    this.canvas.addEventListener('pointerup', this.onPointerUpBound);
    this.canvas.addEventListener('pointercancel', this.onPointerUpBound);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);

    this.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    this.canvas.removeEventListener('pointermove', this.onPointerMoveBound);
    this.canvas.removeEventListener('pointerup', this.onPointerUpBound);
    this.canvas.removeEventListener('pointercancel', this.onPointerUpBound);
    this.releasePointerLock();
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public requestPointerLock(): void {
    try {
      if (this.canvas.requestPointerLock && document.pointerLockElement !== this.canvas) {
        const res = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Pointer lock can be rejected in iframes or touch devices — drag-look seamlessly takes over.
          });
        }
      }
    } catch {
      // Ignore synchronously thrown pointer lock exceptions
    }
  }

  public releasePointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore
    }
    this.dragPointerId = null;
  }

  public clearAllState(): void {
    this.keys.clear();
    this.dragPointerId = null;
    this.rawMouseX = 0;
    this.rawMouseY = 0;
    this.rawTouchX = 0;
    this.rawTouchY = 0;
    this.smoothTouchX = 0;
    this.smoothTouchY = 0;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprinting = false;
  }

  public clearKeysAndMotion(): void {
    this.keys.clear();
    this.rawMouseX = 0;
    this.rawMouseY = 0;
    this.rawTouchX = 0;
    this.rawTouchY = 0;
    this.smoothTouchX = 0;
    this.smoothTouchY = 0;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprinting = false;
    this.dragPointerId = null;
  }

  public setTouchMove(x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const len = Math.hypot(x, y);
    if (len < JOY_DEADZONE) {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      return;
    }
    // Remap [deadzone..1] -> [0..1] smoothly with gentle curve for precision walking
    const clampedLen = Math.min(1, len);
    const normalized = (clampedLen - JOY_DEADZONE) / (1 - JOY_DEADZONE);
    const curved = normalized * (0.65 + 0.35 * normalized);
    const scale = curved / len;
    this.touchMoveX = x * scale;
    this.touchMoveY = y * scale;
  }

  public addTouchLook(dx: number, dy: number): void {
    if (!this.actions.isActiveLookAllowed()) return;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    // Drop impossible single-event digitizer jumps only
    if (Math.abs(dx) > 220 || Math.abs(dy) > 220) return;
    this.rawTouchX += dx;
    this.rawTouchY += dy;
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprinting = active;
  }

  public isSprinting(): boolean {
    return (
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchSprinting
    );
  }

  public getMoveAxis(): MoveAxis {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;

    x += this.touchMoveX;
    y += -this.touchMoveY;

    const mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
      this._moveOut.x = x;
      this._moveOut.y = y;
      this._moveOut.magnitude = 1;
    } else {
      this._moveOut.x = x;
      this._moveOut.y = y;
      this._moveOut.magnitude = mag;
    }
    return this._moveOut;
  }

  /**
   * Drain accumulated mouse & touch look deltas once per animation frame.
   * Mouse look is 1:1 direct (zero mushy lag). Touch look applies light exponential smoothing
   * to remove capacitive screen 1px wobble without feeling floaty.
   */
  public consumeLook(dt: number, mouseSensitivity: number, mobileSensitivity: number): LookDelta {
    const mSens = 0.00215 * mouseSensitivity;
    const tSens = 0.0044 * mobileSensitivity;

    const mx = this.rawMouseX;
    const my = this.rawMouseY;
    this.rawMouseX = 0;
    this.rawMouseY = 0;

    // Drain pending touch delta into responsive low-pass accumulator
    const tx = this.rawTouchX;
    const ty = this.rawTouchY;
    this.rawTouchX = 0;
    this.rawTouchY = 0;

    const blend = 1 - Math.exp(-38 * Math.max(0.001, Math.min(0.05, dt)));
    this.smoothTouchX += (tx - this.smoothTouchX) * blend;
    this.smoothTouchY += (ty - this.smoothTouchY) * blend;

    // Flush tiny residuals so camera comes to a crisp dead stop
    if (Math.abs(this.smoothTouchX) < 0.02 && tx === 0) this.smoothTouchX = 0;
    if (Math.abs(this.smoothTouchY) < 0.02 && ty === 0) this.smoothTouchY = 0;

    this._lookOut.yaw = -(mx * mSens + this.smoothTouchX * tSens);
    this._lookOut.pitch = -(my * mSens + this.smoothTouchY * tSens);
    return this._lookOut;
  }

  public clampPitch(pitch: number): number {
    return Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch));
  }

  private handlePointerLockChange(): void {
    const wasLocked = this.pointerLocked;
    this.pointerLocked = document.pointerLockElement === this.canvas;
    if (this.pointerLocked && !wasLocked) {
      this.lockEngagedAt = performance.now();
      this.lockWarpChecks = 3;
      this.rawMouseX = 0;
      this.rawMouseY = 0;
      // Immediately cancel any drag fallback once pointer lock takes over
      if (this.dragPointerId !== null) {
        try {
          this.canvas.releasePointerCapture(this.dragPointerId);
        } catch {
          // ignore
        }
        this.dragPointerId = null;
      }
    } else if (!this.pointerLocked && wasLocked) {
      this.rawMouseX = 0;
      this.rawMouseY = 0;
    }
    this.actions.onPointerLockChange(this.pointerLocked);
  }

  private handleCanvasPointerDown(e: PointerEvent): void {
    if (!this.actions.isPlaying()) return;
    this.actions.onUnlockAudio();

    // Only handle mouse pointers for pointer-lock / drag-look; touch uses the dedicated right look zone
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;

    if (!this.pointerLocked) {
      this.dragPointerId = e.pointerId;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      this.requestPointerLock();
    }
  }

  private handleCanvasPointerMove(e: PointerEvent): void {
    if (this.pointerLocked) return;
    if (this.dragPointerId === null || e.pointerId !== this.dragPointerId) return;
    if (!this.actions.isActiveLookAllowed()) {
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      return;
    }
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;

    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    if (Math.abs(dx) > 260 || Math.abs(dy) > 260) return;
    // Slight scale boost for drag-look so it feels as agile as pointer lock
    this.rawMouseX += dx * 1.25;
    this.rawMouseY += dy * 1.25;
  }

  private handleCanvasPointerUp(e: PointerEvent): void {
    if (this.dragPointerId !== null && e.pointerId === this.dragPointerId) {
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      this.dragPointerId = null;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.pointerLocked) return;
    if (!this.actions.isActiveLookAllowed()) return;

    const mx = e.movementX;
    const my = e.movementY;
    if (!Number.isFinite(mx) || !Number.isFinite(my)) return;

    // Smart spike rejection ONLY right when pointer lock engages (zero dead-zone freeze!)
    if (this.lockWarpChecks > 0) {
      this.lockWarpChecks--;
      const sinceLock = performance.now() - this.lockEngagedAt;
      if (sinceLock < 140 && (Math.abs(mx) > 120 || Math.abs(my) > 120)) {
        return;
      }
    }

    // Reject only extreme browser/iframe cursor-warp bugs (never drop real fast flick turns!)
    if (Math.abs(mx) > 360 || Math.abs(my) > 360) return;

    this.rawMouseX += mx;
    this.rawMouseY += my;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;

    // Prevent browser scroll/focus jumps on navigation keys while playing
    if (
      this.actions.isPlaying() &&
      (code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space')
    ) {
      e.preventDefault();
    }

    if (code === 'Escape') {
      if (!e.repeat) this.actions.onEscape();
      return;
    }

    if (!this.actions.canAcceptGameplayInput()) return;

    this.keys.add(code);

    if (e.repeat) return;

    if (code === 'KeyE') this.actions.onInteract();
    else if (code === 'KeyC') this.actions.onToggleCrouch();
    else if (code === 'KeyG') this.actions.onDropTiffin();
    else if (code === 'KeyM') this.actions.onOpenManual();
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }
}
