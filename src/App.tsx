import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import {
  createGameState,
  dropPresent,
  getInputState,
  LEVEL_DURATION_SECONDS,
  MAX_HEARTS,
  setPaused,
  updateGame,
} from './game.ts'
import type { GameState, InputState } from './game.ts'
import { drawGameScene } from './gameScene.ts'
import { FestiveAudio, loadAudioSettings } from './festiveAudio.ts'
import type { AudioSettings } from './festiveAudio.ts'
import './App.css'

type Screen = 'title' | 'playing' | 'paused' | 'complete' | 'gameover'

const KEY_TO_DIRECTION: Record<string, keyof InputState> = {
  arrowup: 'up',
  q: 'up',
  arrowdown: 'down',
  a: 'down',
  arrowleft: 'left',
  o: 'left',
  arrowright: 'right',
  p: 'right',
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const howToDialogRef = useRef<HTMLDialogElement>(null)
  const howToButtonRef = useRef<HTMLButtonElement>(null)
  const audioRef = useRef<FestiveAudio>(new FestiveAudio())
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(loadAudioSettings)
  const [audioAvailable, setAudioAvailable] = useState(true)
  const gameRef = useRef<GameState>(createGameState())
  const keysRef = useRef(new Set<string>())
  const touchKeysRef = useRef(new Set<string>())
  const joystickPointerRef = useRef<number | null>(null)
  const lastFeedbackRef = useRef('')
  const reducedMotionRef = useRef(false)
  const [joystick, setJoystick] = useState({ x: 0, y: 0 })
  const [screen, setScreen] = useState<Screen>('title')
  const [score, setScore] = useState(0)
  const [deliveries, setDeliveries] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [collisionLabel, setCollisionLabel] = useState('')
  const [progress, setProgress] = useState(0)
  const [hearts, setHearts] = useState(MAX_HEARTS)
  const [phase, setPhase] = useState('introduction')

  const changeAudio = (changes: Partial<AudioSettings>) => {
    const next = { ...audioSettings, ...changes }
    setAudioSettings(next)
    audioRef.current.update(next)
    if (next.music || next.effects) {
      void audioRef.current.activate().then((ok) => {
        setAudioAvailable(ok)
        if (ok && (screen === 'playing' || screen === 'title')) audioRef.current.setPlaying(true)
      })
    }
  }

  useEffect(() => {
    audioRef.current.setPlaying(screen === 'playing' || screen === 'title')
  }, [screen])

  useEffect(() => {
    if (screen !== 'title') return
    // Browsers block autoplay until the user interacts. Unblock the soundtrack
    // on the first pointer/keyboard gesture without requiring Start Game.
    const unlockAudio = () => {
      void audioRef.current.activate().then((ok) => {
        setAudioAvailable(ok)
        if (ok) audioRef.current.setPlaying(true)
      })
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
    window.addEventListener('pointerdown', unlockAudio, { once: true })
    window.addEventListener('keydown', unlockAudio, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
  }, [screen])

  useEffect(() => {
    const audio = audioRef.current
    return () => audio.dispose()
  }, [])

  const clearTouch = useCallback(() => {
    touchKeysRef.current.clear()
    joystickPointerRef.current = null
    setJoystick({ x: 0, y: 0 })
  }, [])

  useEffect(() => {
    const portrait = window.matchMedia(
      '(pointer: coarse) and (max-width: 760px) and (orientation: portrait)',
    )
    const pauseForPortrait = () => {
      if (portrait.matches && screen === 'playing') {
        setPaused(gameRef.current, true)
        keysRef.current.clear()
        clearTouch()
        setScreen('paused')
      }
    }
    pauseForPortrait()
    portrait.addEventListener('change', pauseForPortrait)
    return () => portrait.removeEventListener('change', pauseForPortrait)
  }, [clearTouch, screen])

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = () => {
      reducedMotionRef.current = preference.matches
    }
    updatePreference()
    preference.addEventListener('change', updatePreference)
    return () => preference.removeEventListener('change', updatePreference)
  }, [])

  const resetGame = useCallback(() => {
    gameRef.current = createGameState()
    keysRef.current.clear()
    clearTouch()
    lastFeedbackRef.current = ''
    setScore(0)
    setDeliveries(0)
    setFeedback('')
    setCollisionLabel('')
    setProgress(0)
    setHearts(MAX_HEARTS)
    setPhase('introduction')
  }, [clearTouch])

  const startGame = useCallback(() => {
    resetGame()
    void audioRef.current.activate().then((ok) => {
      setAudioAvailable(ok)
      if (ok) audioRef.current.setPlaying(true)
    })
    setScreen('playing')
    canvasRef.current?.focus()
  }, [resetGame])

  const handleDrop = useCallback(() => {
    if (dropPresent(gameRef.current)) {
      const message = gameRef.current.feedback
      lastFeedbackRef.current = message
      setFeedback(message)
      audioRef.current.cue('drop')
    }
  }, [])

  const togglePause = useCallback(() => {
    const game = gameRef.current
    if (screen === 'playing') {
      setPaused(game, true)
      keysRef.current.clear()
      clearTouch()
      setScreen('paused')
      audioRef.current.cue('pause')
    } else if (screen === 'paused') {
      setPaused(game, false)
      setScreen('playing')
      void audioRef.current.activate().then((ok) => {
        setAudioAvailable(ok)
        if (ok) audioRef.current.setPlaying(true)
      })
      canvasRef.current?.focus()
    }
  }, [clearTouch, screen])

  const updateJoystick = (event: PointerEvent<HTMLDivElement>) => {
    if (joystickPointerRef.current !== event.pointerId) return
    event.preventDefault()
    const bounds = event.currentTarget.getBoundingClientRect()
    const radius = Math.min(bounds.width, bounds.height) * 0.4
    const dx = (event.clientX - (bounds.left + bounds.width / 2)) / radius
    const dy = (event.clientY - (bounds.top + bounds.height / 2)) / radius
    const length = Math.max(1, Math.hypot(dx, dy))
    const x = dx / length
    const y = dy / length
    const keys = touchKeysRef.current
    keys.clear()
    if (x < -0.25) keys.add('o')
    if (x > 0.25) keys.add('p')
    if (y < -0.25) keys.add('q')
    if (y > 0.25) keys.add('a')
    setJoystick({ x, y })

  }

  const endJoystick = (event: PointerEvent<HTMLDivElement>) => {
    if (joystickPointerRef.current === event.pointerId) clearTouch()
  }

  const handleCanvasPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 || screen !== 'playing') {
      return
    }
    event.preventDefault()
    event.currentTarget.focus()
    handleDrop()
  }

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) {
      return
    }

    if (screen !== 'playing') {
      drawGameScene(context, gameRef.current, reducedMotionRef.current)
      return
    }

    let animationFrame = 0
    let previousFrame = 0
    let lastHudUpdate = 0

    const renderFrame = (timestamp: number) => {
      const deltaSeconds =
        previousFrame === 0
          ? 0
          : Math.max(0, (timestamp - previousFrame) / 1000)
      previousFrame = timestamp

      const game = gameRef.current
      const keys = new Set([...keysRef.current, ...touchKeysRef.current])
      const input = getInputState(keys)
      const events = updateGame(game, deltaSeconds, input)
      audioRef.current.setMovement(input.up || input.down || input.left || input.right)
      for (const event of events) {
        if (event.type === 'delivery') audioRef.current.cue(event.grade === 'perfect' ? 'perfect' : event.grade === 'assisted' ? 'assisted' : 'delivery')
        else if (event.type === 'miss') audioRef.current.cue('miss')
        else if (event.type === 'hit') {
          audioRef.current.cue(event.hazard)
          const labels: Record<string, string> = { bird: 'BIRD STRIKE', tree: 'TREE COLLISION', building: 'BUILDING COLLISION', rooftop: 'ROOFTOP IMPACT', chimney: 'CHIMNEY COLLISION' }
          setCollisionLabel(labels[event.hazard] ?? 'SLEIGH COLLISION')
        }
        else if (event.type === 'cloud') audioRef.current.cue('cloud')
        else if (event.type === 'level-complete') audioRef.current.cue('complete')
        else if (event.type === 'game-over') audioRef.current.cue('gameover')
        if (event.type === 'delivery') {
          setScore(event.score)
          setDeliveries(event.deliveries)
        }
      }
      if (game.feedback !== lastFeedbackRef.current) {
        lastFeedbackRef.current = game.feedback
        setFeedback(game.feedback)
      }

      drawGameScene(context, game, reducedMotionRef.current)

      if (timestamp - lastHudUpdate >= 120) {
        lastHudUpdate = timestamp
        setProgress(game.progress)
        setHearts(game.hearts)
        setPhase(game.phase)
      }

      if (game.levelComplete) {
        setScreen('complete')
        return
      }
      if (game.gameOver) {
        setScreen('gameover')
        return
      }
      animationFrame = window.requestAnimationFrame(renderFrame)
    }

    animationFrame = window.requestAnimationFrame(renderFrame)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setPaused(gameRef.current, true)
        keysRef.current.clear()
        clearTouch()
        setScreen('paused')
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.cancelAnimationFrame(animationFrame)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [clearTouch, screen])

  useEffect(() => {
    const activeKeys = keysRef.current
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      const target = event.target
      const isFormControl =
        target instanceof HTMLElement &&
        Boolean(target.closest('button, input, textarea, select'))
      if (howToDialogRef.current?.open) return
      if (screen === 'title' && key === 'enter' && !event.repeat && !isFormControl) {
        event.preventDefault()
        startGame()
        return
      }
      if (KEY_TO_DIRECTION[key] || (key === ' ' && !isFormControl) || key === 'escape') {
        event.preventDefault()
      }

      if (key === 'r') {
        event.preventDefault()
        startGame()
        return
      }
      if (key === 'escape' && !event.repeat) {
        togglePause()
        return
      }
      if (isFormControl) {
        return
      }
      if (screen !== 'playing') {
        return
      }
      if (key === ' ' && !event.repeat) {
        handleDrop()
        return
      }
      activeKeys.add(key)
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      activeKeys.delete(event.key.toLowerCase())
    }

    const handleBlur = () => {
      activeKeys.clear()
      clearTouch()
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [clearTouch, handleDrop, screen, startGame, togglePause])

  return (
    <main className="app-shell">
      <header className="brand-bar">
        <div className="experience-label">
          <span className="brand-spark" aria-hidden="true">
            ✦
          </span>
          The Gift of Learning
        </div>
        <span className="phase-label">PHASE 1 / LONDON</span>
        <div className="audio-controls" role="group" aria-label="Game audio">
          <button type="button" aria-pressed={!audioSettings.music && !audioSettings.effects}
            onClick={() => {
              const muted = audioSettings.music || audioSettings.effects
              changeAudio({ music: !muted, effects: !muted })
            }}>
            {audioSettings.music || audioSettings.effects ? '♫ Sound on' : '♪ Muted'}
          </button>
          <label>
            Volume
            <input type="range" min="0" max="100" step="5"
              aria-label="Game volume"
              value={Math.round(audioSettings.volume * 100)}
              onChange={(event) => changeAudio({ volume: Number(event.target.value) / 100 })} />
          </label>
          <label>
            <input type="checkbox" checked={audioSettings.music}
              onChange={(event) => changeAudio({ music: event.target.checked })} />
            Music
          </label>
          <label>
            <input type="checkbox" checked={audioSettings.effects}
              onChange={(event) => changeAudio({ effects: event.target.checked })} />
            Effects
          </label>
          {!audioAvailable && <span role="status">Audio unavailable in this browser</span>}
        </div>
      </header>

      <section className={`game-panel game-panel--${screen}`}>
        {screen !== 'title' && (
          <div className="game-hud">
            <div className="level-name">
              <span className="level-dot" aria-hidden="true" />
              <div>
                <strong>London delivery run</strong>
                <span>
                  {phase} · {Math.round(progress * LEVEL_DURATION_SECONDS)}s /{' '}
                  {LEVEL_DURATION_SECONDS}s
                </span>
              </div>
            </div>
            <div
              className="route-progress"
              aria-label={`${Math.round(progress * 100)}% route complete`}
            >
              <div className="route-progress__track">
                <span style={{ width: `${Math.min(100, progress * 100)}%` }} />
              </div>
              <small>{Math.round(progress * 100)}%</small>
            </div>
            <div
              className="heart-count"
              aria-label={`${hearts} of ${MAX_HEARTS} hearts`}
            >
              {'♥'.repeat(hearts)}<span>{'♡'.repeat(MAX_HEARTS - hearts)}</span>
            </div>
            <div className="scoreboard" aria-live="polite">
              <span className="score-icon" aria-hidden="true">
                ★
              </span>
              <span>
                <strong>{score}</strong>
                <small>POINTS</small>
              </span>
            </div>
            <div className="delivery-count" aria-live="polite">
              {deliveries}
              <small>DELIVERIES</small>
            </div>
            {(screen === 'playing' || screen === 'paused') && (
              <button
                className="restart-button"
                type="button"
                onClick={togglePause}
                aria-label={screen === 'playing' ? 'Pause game' : 'Resume game'}
              >
                {screen === 'playing' ? 'Ⅱ' : '▶'}
                <span>{screen === 'playing' ? 'Pause' : 'Resume'}</span>
              </button>
            )}
            <button
              className="restart-button"
              type="button"
              onClick={startGame}
              aria-label="Restart game"
            >
              ↻ <span>Restart</span>
            </button>
          </div>
        )}

        <div className="playfield">
          <canvas
            ref={canvasRef}
            className="game-canvas"
            width={1000}
            height={560}
            tabIndex={0}
            role="img"
            aria-label="A snowy London scene. Guide Santa above the city and drop presents onto the glowing MO delivery rooftop."
            onPointerDown={handleCanvasPointerDown}
          />

          {screen === 'title' && (
            <>
              <div className="landing-artwork" aria-hidden="true" />
              <div className="title-overlay landing-overlay">
                <div className="landing-brand" aria-label="Motability Operations">
                  <span className="landing-brand-mark" aria-hidden="true" />
                  <span>Motability<br />Operations</span>
                </div>
                <div className="landing-content">
                  <div className="landing-present-bow" aria-hidden="true">
                    <span className="landing-bow-left" />
                    <span className="landing-bow-right" />
                    <span className="landing-bow-base" />
                  </div>
                  <h1>The Gift of<br /><span>Learning</span></h1>
                  <p className="landing-description">
                    Help Santa deliver the Gift of Learning<br className="landing-desktop-break" /> to all four MO locations!
                  </p>
                  <div className="landing-actions">
                    <button className="play-button landing-play" type="button" onClick={startGame}>
                      <span aria-hidden="true">▶</span> Play game
                    </button>
                    <button className="landing-howto" type="button" ref={howToButtonRef}
                      onClick={() => howToDialogRef.current?.showModal()}>
                      <span aria-hidden="true">ⓘ</span> How to play
                    </button>
                  </div>
                </div>
                <div className="landing-bottom-caption">LONDON · BRISTOL · COALVILLE · EDINBURGH <span className="landing-audio-hint">· Click or tap to hear the music</span></div>
              </div>
              <dialog ref={howToDialogRef} className="landing-howto-dialog"
                aria-labelledby="howto-heading"
                onClose={() => howToButtonRef.current?.focus()}>
                <div className="landing-dialog-content">
                  <p className="landing-dialog-kicker">YOUR FESTIVE MISSION</p>
                  <h2 id="howto-heading">How to play</h2>
                  <p>Fly Santa through snowy London, avoid hazards and deliver the Gift of Learning to the glowing MO rooftop.</p>
                  <div className="landing-instructions-grid">
                    <div><strong>Fly Santa</strong><span>Arrow keys or Q / A / O / P</span></div>
                    <div><strong>Drop a gift</strong><span>Space, mouse click or DROP on touch</span></div>
                    <div><strong>Pause / resume</strong><span>Escape</span></div>
                    <div><strong>Try again</strong><span>R or Restart</span></div>
                  </div>
                  <p>Aim for the centre of the delivery zone to score more points. Look after Santa's three hearts!</p>
                  <button className="play-button landing-close-howto" type="button"
                    onClick={() => howToDialogRef.current?.close()}>Got it</button>
                </div>
              </dialog>
            </>
          )}

          {screen === 'playing' && feedback && (
            <div
              key={`${feedback}-${collisionLabel}`}
              className={`delivery-feedback ${
                feedback.startsWith('MISSED')
                  ? 'delivery-feedback--miss'
                  : /SLEIGH TROUBLE|final crash/i.test(
                        feedback,
                      )
                    ? 'delivery-feedback--hit'
                    : ''
              }`}
              role="status"
              aria-live="polite"
            >
              <span className="feedback-symbol" aria-hidden="true">{feedback.startsWith('SLEIGH TROUBLE') ? '!' : feedback.startsWith('MISSED') ? '↘' : feedback.startsWith('Snow cloud') ? '❄' : '★'}</span>
              <span>{feedback.startsWith('SLEIGH TROUBLE') ? `${collisionLabel || 'SLEIGH COLLISION'} — WATCH OUT!` : feedback}</span>
            </div>
          )}

          {screen === 'paused' && (
            <div className="completion-overlay">
              <div className="completion-card">
                <p className="eyebrow">ROUTE PAUSED</p>
                <h2>Take a breather</h2>
                <p>Press Escape to continue your London run.</p>
                <button
                  className="play-button"
                  type="button"
                  onClick={togglePause}
                >
                  Resume
                </button>
              </div>
            </div>
          )}

          {(screen === 'complete' || screen === 'gameover') && (
            <div className="completion-overlay">
              <div className="completion-card">
                <div className={`completion-character ${screen === 'gameover' ? 'completion-character--crash' : ''}`} aria-hidden="true" />
                <span className="completion-star" aria-hidden="true">
                  {screen === 'complete' ? '★' : '♥'}
                </span>
                <p className="eyebrow">
                  {screen === 'complete' ? 'MISSION ACCOMPLISHED' : 'RUN OVER'}
                </p>
                <h2>
                  {screen === 'complete'
                    ? 'LONDON DELIVERED!'
                    : 'SANTA DOWN!'}
                </h2>
                <p>
                  {screen === 'complete'
                    ? `You completed the London route and delivered ${deliveries} gift${deliveries === 1 ? '' : 's'} to the MO office.`
                    : 'The hazards caught up with Santa. Restart for another run.'}
                </p>
                <div className="completion-score">
                  <strong>{score}</strong>
                  <span>POINTS EARNED</span>
                </div>
                <button
                  className="play-button"
                  type="button"
                  onClick={startGame}
                >
                  <span aria-hidden="true">↻</span>
                  Play again
                </button>
              </div>
            </div>
          )}
        </div>

        {(screen === 'playing' || screen === 'paused') && (
          <footer className="game-controls">
            <p>
              <strong>FLY</strong>
              <span>QAOP / Arrow keys</span>
            </p>
            <span className="controls-separator" />
            <p>
              <strong>GIFT</strong>
              <span>Space · Pause: Esc</span>
            </p>
          </footer>
        )}
        {screen === 'playing' && (
          <div className="touch-controls" aria-label="Touch controls">
            <div
              className="touch-joystick"
              aria-label="Touch joystick for moving Santa"
              onPointerDown={(event) => {
                if (joystickPointerRef.current !== null) return
                joystickPointerRef.current = event.pointerId
                event.currentTarget.setPointerCapture(event.pointerId)
                updateJoystick(event)
              }}
              onPointerMove={updateJoystick}
              onPointerUp={endJoystick}
              onPointerCancel={endJoystick}
              onLostPointerCapture={endJoystick}
            >
              <span
                className="touch-joystick__knob"
                style={{ transform: `translate(${joystick.x * 32}px, ${joystick.y * 32}px)` }}
              />
            </div>
            <button type="button" className="touch-drop" onPointerDown={(event) => {
              event.preventDefault()
              handleDrop()
            }} onClick={(event) => {
              if (event.detail === 0) handleDrop()
            }}>
              DROP
            </button>
          </div>
        )}
        <div className="rotate-message" role="status">ROTATE YOUR PHONE TO PLAY</div>
      </section>

      <p className="prototype-note">The Gift of Learning · London</p>
    </main>
  )
}

export default App
