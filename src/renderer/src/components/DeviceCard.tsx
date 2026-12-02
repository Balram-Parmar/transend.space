import type { Device } from '@src/shared/types'
import { initials, timeAgo } from '@renderer/lib/format'
import styles from '@renderer/components/DeviceCard.module.css'

export function DeviceCard({ device, onSelect }: { device: Device; onSelect: () => void }) {
  return (
    <li>
      <button type="button" className={styles.card} onClick={onSelect}>
        <span className={styles.avatar}>{initials(device.name)}</span>
        <span className={styles.details}>
          <span className={styles.title}>{device.name}</span>
          <span className={styles.meta}>
            {device.ip}:{device.port} · {device.fromInterface}
            {device.mask ? ` · ${device.mask}` : ''}
          </span>
        </span>
        <span className={styles.side}>
          <span className={styles.seen}>{timeAgo(device.lastSeen)}</span>
          <span className={styles.send}>Send files</span>
        </span>
      </button>
    </li>
  )
}
