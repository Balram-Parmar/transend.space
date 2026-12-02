import { useEffect, useState } from 'react'
import styles from '@renderer/components/TitleBar.module.css'

export function TitleBar({ pending, active }: { pending: number; active: number }) {
  const [maximized, setMaximized] = useState(false)
  const controls = window.backend.windowControls

  useEffect(() => {
    let mounted = true
    void controls.isMaximized().then((value) => {
      if (mounted) setMaximized(value)
    })
    const unsubscribe = controls.onMaximizeChange(setMaximized)
    return () => {
      mounted = false
      unsubscribe()
    }
  }, [controls])

  return (
    <header className={styles.titlebar}>
      <div className={styles.drag} onDoubleClick={controls.toggleMaximize}>
        <div className={styles.brand}>
          <img src="./icon.svg" alt="" draggable={false} />
          <span>Transends</span>
        </div>
        <div className={styles.status}>
          <span className={styles.dot} data-live={active > 0} aria-hidden="true" />
          <span className={styles.state}>{active > 0 ? 'In progress' : 'Ready'}</span>
          {pending > 0 && <span className={styles.badge}>{pending} to review</span>}
        </div>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className={styles.control}
          aria-label="Minimize"
          onClick={controls.minimize}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 6h8" />
          </svg>
        </button>
        <button
          type="button"
          className={styles.control}
          aria-label={maximized ? 'Restore' : 'Maximize'}
          onClick={controls.toggleMaximize}
        >
          {maximized ? (
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3.5 2.5h6v6h-6z" />
              <path d="M2.5 3.5v6h6" />
            </svg>
          ) : (
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <rect x="2.5" y="2.5" width="7" height="7" rx="1" />
            </svg>
          )}
        </button>
        <button
          type="button"
          className={`${styles.control} ${styles.close}`}
          aria-label="Close"
          onClick={controls.close}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 3l6 6M9 3l-6 6" />
          </svg>
        </button>
      </div>
    </header>
  )
}
