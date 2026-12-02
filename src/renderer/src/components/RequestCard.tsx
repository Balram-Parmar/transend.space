import type { Transfer } from '@src/shared/types'
import { formatBytes, initials } from '@renderer/lib/format'
import styles from '@renderer/components/RequestCard.module.css'

export function RequestCard({
  transfer,
  onDecide
}: {
  transfer: Transfer
  onDecide: (accept: boolean) => void
}) {
  const total = transfer.files.reduce((sum, file) => sum + file.size, 0)

  return (
    <li className={styles.card}>
      <div className={styles.identity}>
        <span className={styles.avatar}>{initials(transfer.peerDevice.name)}</span>
        <div className={styles.details}>
          <p className={styles.title}>{transfer.peerDevice.name} wants to send files</p>
          <p className={styles.meta}>
            {transfer.files.length} {transfer.files.length === 1 ? 'file' : 'files'} ·{' '}
            {formatBytes(total)} · {transfer.peerDevice.ip}:{transfer.peerDevice.port}
          </p>
        </div>
      </div>

      <p className={styles.files} title={transfer.files.map((file) => file.name).join(', ')}>
        {transfer.files.map((file) => file.name).join(', ')}
      </p>

      <div className={styles.actions}>
        <button type="button" className={styles.decline} onClick={() => onDecide(false)}>
          Decline
        </button>
        <button type="button" className={styles.accept} onClick={() => onDecide(true)}>
          Accept
        </button>
      </div>
    </li>
  )
}
