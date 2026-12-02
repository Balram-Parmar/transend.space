import { useEffect, useState } from 'react'
import type { BackendState, Device } from '@src/shared/types'
import { getState, subscribe } from '@renderer/store/FrontendStore'
import { TitleBar } from '@renderer/components/TitleBar'
import { RequestCard } from '@renderer/components/RequestCard'
import { TransferCard } from '@renderer/components/TransferCard'
import { DeviceCard } from '@renderer/components/DeviceCard'
import { initials } from '@renderer/lib/format'
import styles from '@renderer/App.module.css'

function decide(transferId: string, accept: boolean): void {
  void window.backend.decideTransfer({ transferId, accept })
}

function Empty({ children }: { children: string }) {
  return <p className={styles.empty}>{children}</p>
}

export default function App() {
  const [state, setState] = useState<BackendState>(getState())

  useEffect(() => subscribe(setState), [])

  const incoming = state.activeTransfers.filter(
    (transfer) => transfer.direction === 'incoming' && transfer.status === 'pending'
  )
  const active = state.activeTransfers.filter(
    (transfer) =>
      transfer.status !== 'completed' &&
      transfer.status !== 'rejected' &&
      transfer.status !== 'cancelled' &&
      !(transfer.direction === 'incoming' && transfer.status === 'pending')
  )

  return (
    <>
      <TitleBar pending={incoming.length} active={active.length} />
      <div className={styles.page}>
        <main className={styles.main}>
          <header className={styles.hero}>
            <div className={styles.you}>
              <span className={styles.youAvatar}>{initials(state.myDevice.name)}</span>
              <span className={styles.youText}>
                <span className={styles.youLabel}>You</span>
                <span className={styles.youName}>{state.myDevice.name}</span>
              </span>
            </div>
            <p className={styles.heroNote}>Ready to send and receive on your local network.</p>
          </header>

          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <div>
                <h1 className={styles.heading}>Waiting for you</h1>
                <p className={styles.blurb}>Nothing is written to disk until you accept it.</p>
              </div>
              <span className={styles.count} data-tone="warn">
                {incoming.length}
              </span>
            </div>
            {incoming.length === 0 ? (
              <Empty>No incoming requests right now.</Empty>
            ) : (
              <ul className={styles.list}>
                {incoming.map((transfer) => (
                  <RequestCard
                    key={transfer.id}
                    transfer={transfer}
                    onDecide={(accept) => decide(transfer.id, accept)}
                  />
                ))}
              </ul>
            )}
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <div>
                <h2 className={styles.heading}>In progress</h2>
                <p className={styles.blurb}>
                  Transfers waiting on or moving across your network.
                </p>
              </div>
              <span className={styles.count}>{active.length}</span>
            </div>
            {active.length === 0 ? (
              <Empty>No transfers in progress.</Empty>
            ) : (
              <ul className={styles.list}>
                {active.map((transfer) => (
                  <TransferCard key={transfer.id} transfer={transfer} />
                ))}
              </ul>
            )}
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <div>
                <h2 className={styles.heading}>Nearby devices</h2>
                <p className={styles.blurb}>Click a device to choose files and send them.</p>
              </div>
              <span className={styles.count}>{state.connectedDevices.length}</span>
            </div>
            {state.connectedDevices.length === 0 ? (
              <Empty>
                No devices yet. Both machines need Transends open on the same network (UDP 41234).
              </Empty>
            ) : (
              <ul className={styles.list}>
                {state.connectedDevices.map((device: Device) => (
                  <DeviceCard
                    key={device.id}
                    device={device}
                    onSelect={() => window.backend.selectFilesToSend(device)}
                  />
                ))}
              </ul>
            )}
          </section>
        </main>
      </div>
    </>
  )
}
