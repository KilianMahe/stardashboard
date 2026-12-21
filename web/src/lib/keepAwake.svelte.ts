// Keeps the screen on while the dashboard is in full screen: with the Screen Wake Lock API where the
// browser allows it (a secure context: this PC, on localhost), otherwise with a silent video played
// in a loop (a tablet that opens the dashboard in plain HTTP on the local network).
//
// Chromium (Chrome, Brave, Edge on Android) keeps the screen on for a playing video only when the
// video is visible and big enough, or audible: a muted 1-pixel video does nothing. So the video
// covers the whole window, behind the dashboard, almost transparent. It starts inside the player's
// click (browsers refuse to start a video outside a gesture), and starts again if it pauses.

/** How the screen is kept on: not at all, by a wake lock, by the video, or it failed. */
export type AwakeMode = 'off' | 'wake-lock' | 'video' | 'failed'

/** The video that keeps the screen on. */
export interface AwakeVideo {
  /** Starts it; called inside the click. Resolves once it plays. */
  play(): Promise<void>
  stop(): void
  /** Whether it is playing now. */
  playing(): boolean
  /** Its current time, in seconds: it must move forward. */
  time(): number
}

/** The browser parts used here, so that tests can stand in for them. */
export interface AwakeHost {
  wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> }
  secure: boolean
  /** The video, made once; `onpause` is called when it stops by itself. */
  video(onpause: () => void): AwakeVideo
  /** Waits, in milliseconds. */
  wait(ms: number): Promise<void>
  /** Calls `check` every few seconds until the returned function is called. */
  every(ms: number, check: () => void): () => void
}

/** How long the video gets to show it moves, and how often it is checked after. */
export const PROOF_MS = 1500
export const CHECK_MS = 5000

export const VIDEO_URL = '/keep-awake.webm'

/** What the logs of the bridge receive: the mode and how it came about. */
export type AwakeReport = (mode: AwakeMode, detail: string) => void

function browserVideo(onpause: () => void): AwakeVideo {
  let element: HTMLVideoElement | null = null
  let stopping = false
  const make = (): HTMLVideoElement => {
    const video = document.createElement('video')
    video.src = VIDEO_URL
    video.muted = true
    video.defaultMuted = true
    video.loop = true
    video.playsInline = true
    video.setAttribute('muted', '')
    video.setAttribute('playsinline', '')
    video.setAttribute('aria-hidden', 'true')
    video.tabIndex = -1
    video.dataset.keepAwake = ''
    // The whole window, behind the dashboard, almost transparent: visible and big enough for the
    // browser, not for the eye.
    Object.assign(video.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100vh',
      objectFit: 'cover',
      opacity: '0.02',
      zIndex: '-1',
      pointerEvents: 'none',
    })
    video.addEventListener('pause', () => {
      if (!stopping && !video.ended) onpause()
    })
    document.body.prepend(video)
    return video
  }
  return {
    play() {
      stopping = false
      element ??= make()
      return element.play()
    },
    stop() {
      stopping = true
      element?.pause()
      element?.remove()
      element = null
    },
    playing() {
      return element !== null && !element.paused
    },
    time() {
      return element?.currentTime ?? 0
    },
  }
}

function browserHost(): AwakeHost {
  return {
    wakeLock: (navigator as Navigator & { wakeLock?: AwakeHost['wakeLock'] }).wakeLock,
    secure: window.isSecureContext,
    video: browserVideo,
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    every: (ms, check) => {
      const timer = setInterval(check, ms)
      return () => clearInterval(timer)
    },
  }
}

/** The name of an error, for the logs (never a page text). */
function errorName(err: unknown): string {
  return err instanceof Error ? err.name || 'Error' : 'Error'
}

export class KeepAwake {
  mode = $state<AwakeMode>('off')
  private lock: { release(): Promise<void> } | null = null
  private video: AwakeVideo | null = null
  private stopChecks: (() => void) | null = null
  private lastTime = -1
  private wanted = false
  private readonly host: () => AwakeHost
  private readonly report: AwakeReport

  constructor(host: () => AwakeHost = browserHost, report: AwakeReport = () => {}) {
    this.host = host
    this.report = report
  }

  private set(mode: AwakeMode, detail: string): void {
    this.mode = mode
    this.report(mode, detail)
  }

  /**
   * Keeps the screen on, until `release`. Call it inside the player's click: the video must start
   * there.
   */
  hold(): Promise<void> {
    this.wanted = true
    if (this.lock || this.video?.playing()) return Promise.resolve()
    const host = this.host()
    if (host.secure && host.wakeLock) return this.tryLock(host)
    return this.playVideo(host, host.wakeLock ? 'wake lock: not a secure page' : 'wake lock: none')
  }

  private async tryLock(host: AwakeHost): Promise<void> {
    try {
      const lock = await host.wakeLock!.request('screen')
      if (!this.wanted) return void lock.release().catch(() => {})
      this.lock = lock
      this.set('wake-lock', 'wake lock')
    } catch (err) {
      // Refused (battery saver…): the video may still work.
      await this.playVideo(host, `wake lock refused: ${errorName(err)}`)
    }
  }

  private async playVideo(host: AwakeHost, why: string): Promise<void> {
    const video = (this.video ??= host.video(() => void this.restart()))
    try {
      await video.play()
    } catch (err) {
      this.stopVideo()
      this.set('failed', `video refused: ${errorName(err)} (${why})`)
      return
    }
    // play() resolved: the video must also move forward before the icon says so.
    const start = video.time()
    await host.wait(PROOF_MS)
    if (!this.wanted || this.video !== video) return
    if (!(video.time() > start)) {
      this.stopVideo()
      this.set('failed', `video does not move (${why})`)
      return
    }
    this.lastTime = video.time()
    this.set('video', `video playing (${why})`)
    this.stopChecks?.()
    this.stopChecks = host.every(CHECK_MS, () => void this.check())
  }

  /** Every few seconds: the video still moves, else it is played again. */
  async check(): Promise<void> {
    const video = this.video
    if (!this.wanted || !video) return
    const now = video.time()
    const moved = now !== this.lastTime
    this.lastTime = now
    if (moved && video.playing()) return
    this.report(this.mode, `video stuck at ${now.toFixed(1)} s, played again`)
    await this.restart()
  }

  /** The video paused by itself (the browser, a hidden page): play it again. */
  private async restart(): Promise<void> {
    if (!this.wanted || !this.video) return
    try {
      await this.video.play()
      this.report('video', 'video playing again after a pause')
    } catch (err) {
      this.set('failed', `video stopped: ${errorName(err)}`)
    }
  }

  private stopVideo(): void {
    this.stopChecks?.()
    this.stopChecks = null
    this.video?.stop()
    this.video = null
  }

  /** Lets the screen sleep again. */
  release(): void {
    const was = this.mode
    this.wanted = false
    void this.lock?.release().catch(() => {})
    this.lock = null
    this.stopVideo()
    this.mode = 'off'
    if (was !== 'off') this.report('off', 'full screen left')
  }

  /** A wake lock is dropped when the page is hidden: take it again when the page comes back. */
  async resume(): Promise<void> {
    if (!this.wanted) return
    if (this.lock) {
      void this.lock.release().catch(() => {})
      this.lock = null
    }
    if (this.video && !this.video.playing()) await this.restart()
    else if (!this.video) await this.hold()
  }
}
