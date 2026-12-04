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
  const gameRef = useRef<GameState>(createGameState())
  const keysRef = useRef(new Set<string>())
  const lastFeedbackRef = useRef('')
  const reducedMotionRef = useRef(false)
  const [screen, setScreen] = useState<Screen>('title')
  const [score, setScore] = useState(0)
  const [deliveries, setDeliveries] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [progress, setProgress] = useState(0)
  const [hearts, setHearts] = useState(MAX_HEARTS)
  const [phase, setPhase] = useState('introduction')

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
    lastFeedbackRef.current = ''
    setScore(0)
    setDeliveries(0)
    setFeedback('')
    setProgress(0)
    setHearts(MAX_HEARTS)
    setPhase('introduction')
  }, [])

  const startGame = useCallback(() => {
    resetGame()
    setScreen('playing')
    canvasRef.current?.focus()
  }, [resetGame])

  const handleDrop = useCallback(() => {
    if (dropPresent(gameRef.current)) {
      const message = gameRef.current.feedback
      lastFeedbackRef.current = message
      setFeedback(message)
    }
  }, [])

  const togglePause = useCallback(() => {
    const game = gameRef.current
    if (screen === 'playing') {
      setPaused(game, true)
      keysRef.current.clear()
      setScreen('paused')
    } else if (screen === 'paused') {
      setPaused(game, false)
      setScreen('playing')
      canvasRef.current?.focus()
    }
  }, [screen])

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
      const events = updateGame(game, deltaSeconds, getInputState(keysRef.current))
      for (const event of events) {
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
        setScreen('paused')
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.cancelAnimationFrame(animationFrame)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [screen])

  useEffect(() => {
    const activeKeys = keysRef.current
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (KEY_TO_DIRECTION[key] || key === ' ' || key === 'escape') {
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
      const target = event.target
      if (
        target instanceof HTMLElement &&
        target.closest('button, input, textarea, select')
      ) {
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

    const handleBlur = () => activeKeys.clear()
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [handleDrop, screen, startGame, togglePause])

  return (
    <main className="app-shell">
      <header className="brand-bar">
        <div className="brand-lockup" aria-label="Motability Operations">
          <span className="brand-monogram">MO</span>
          <span className="brand-name">
            Motability
            <br />
            Operations
          </span>
        </div>
        <div className="experience-label">
          <span className="brand-spark" aria-hidden="true">
            ✦
          </span>
          Santa&apos;s Special Delivery
        </div>
        <span className="phase-label">PHASE 1 / LONDON</span>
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
            <div className="title-overlay">
              <div className="title-copy">
                <p className="eyebrow">
                  <span className="eyebrow-star" aria-hidden="true">
                    ✦
                  </span>
                  A FESTIVE LONDON ADVENTURE
                </p>
                <h1>
                  The Gift
                  <br />
                  <span>of Learning</span>
                </h1>
                <p className="title-description">
                  Fly Santa through London, dodge hazards and deliver a final
                  gift to the MO rooftop.
                </p>
                <button
                  className="play-button"
                  type="button"
                  onClick={startGame}
                >
                  <span aria-hidden="true">▶</span>
                  Play game
                </button>
                <p className="title-footnote">
                  A 90-second London run. One special destination.
                </p>
              </div>
              <div className="title-instructions">
                <span className="instruction-icon" aria-hidden="true">
                  ↑
                </span>
                <span>
                  <strong>FLY</strong>
                  <small>QAOP / ARROWS</small>
                </span>
                <span className="instruction-divider" />
                <span className="instruction-icon gift-icon" aria-hidden="true">
                  +
                </span>
                <span>
                  <strong>DROP A GIFT</strong>
                  <small>SPACE OR CLICK</small>
                </span>
              </div>
              <span className="title-location">LONDON, UNITED KINGDOM</span>
            </div>
          )}

          {screen === 'playing' && feedback && (
            <div
              className={`delivery-feedback ${
                feedback.startsWith('Missed')
                  ? 'delivery-feedback--miss'
                  : /collision|watch out|obstacle|christmas tree|final crash/i.test(
                        feedback,
                      )
                    ? 'delivery-feedback--hit'
                    : ''
              }`}
              role="status"
              aria-live="polite"
            >
              {feedback}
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
                <span className="completion-star" aria-hidden="true">
                  {screen === 'complete' ? '★' : '♥'}
                </span>
                <p className="eyebrow">
                  {screen === 'complete' ? 'MISSION ACCOMPLISHED' : 'RUN OVER'}
                </p>
                <h2>
                  {screen === 'complete'
                    ? 'London is glowing!'
                    : 'Santa needs a rest'}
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
            <div
              className="touch-controls"
              aria-label="Touch controls"
              onPointerLeave={() => keysRef.current.clear()}
            >
              <button
                type="button"
                aria-label="Move Santa up"
                onPointerDown={() => keysRef.current.add('q')}
                onPointerUp={() => keysRef.current.delete('q')}
                onPointerCancel={() => keysRef.current.delete('q')}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="Drop a present"
                onClick={handleDrop}
              >
                Gift
              </button>
              <button
                type="button"
                aria-label="Move Santa left"
                onPointerDown={() => keysRef.current.add('o')}
                onPointerUp={() => keysRef.current.delete('o')}
                onPointerCancel={() => keysRef.current.delete('o')}
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Move Santa down"
                onPointerDown={() => keysRef.current.add('a')}
                onPointerUp={() => keysRef.current.delete('a')}
                onPointerCancel={() => keysRef.current.delete('a')}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label="Move Santa right"
                onPointerDown={() => keysRef.current.add('p')}
                onPointerUp={() => keysRef.current.delete('p')}
                onPointerCancel={() => keysRef.current.delete('p')}
              >
                →
              </button>
            </div>
          </footer>
        )}
      </section>

      <p className="prototype-note">
        A standalone Phase 1 game prototype for The Gift of Learning.
      </p>
    </main>
  )
}

export default App
