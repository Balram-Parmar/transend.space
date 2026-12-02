import type { Transfer } from '@src/shared/types'
import { formatBytes, formatPercent, initials } from '@renderer/lib/format'
import { isRunning, STATUS_COPY, transferBytes } from '@renderer/lib/transfer'
import styles from '@renderer/components/TransferCard.module.css'

export function TransferCard({ transfer }: { transfer: Transfer }) {
  const { done, total } = transferBytes(transfer)
  const ratio = total > 0 ? done / total : 0
  const running = isRunning(transfer)
  const incoming = transfer.direction === 'incoming'

  return (
    <li className={styles.card}>
      <div className={styles.row}>
        <div className={styles.identity}>
          <span className={styles.avatar}>{initials(transfer.peerDevice.name)}</span>
          <div>
            <p className={styles.title}>
              <span className={styles.muted}>
                {incoming ? 'Receiving from ' : 'Sending to '}
              </span>
              {transfer.peerDevice.name}
            </p>
            <p className={styles.meta}>
              {transfer.files.length} {transfer.files.length === 1 ? 'file' : 'files'} ·{' '}
              {formatBytes(total)}
            </p>
          </div>
        </div>
        <span className={styles.status} data-state={transfer.status}>
          <span className={styles.dot} data-live={running} aria-hidden="true" />
          {STATUS_COPY[transfer.status]}
        </span>
      </div>

      <div className={styles.track}>
        <div className={styles.fill} style={{ width: formatPercent(ratio) }} />
      </div>
      <div className={styles.progress}>
        <span>
          {formatBytes(done)} of {formatBytes(total)}
        </span>
        <span className={styles.percent}>{formatPercent(ratio)}</span>
      </div>
    </li>
  )
}
