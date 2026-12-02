import type { Transfer, TransferStatus } from '@src/shared/types'

export const STATUS_COPY: Record<TransferStatus, string> = {
  pending: 'Waiting',
  accepted: 'Accepted',
  uploading: 'Sending',
  downloading: 'Receiving',
  rejected: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Complete'
}

export function isRunning(transfer: Transfer): boolean {
  return transfer.status === 'uploading' || transfer.status === 'downloading'
}

export function transferBytes(transfer: Transfer): { done: number; total: number } {
  return transfer.files.reduce(
    (sum, file) => ({
      done: sum.done + (file.transferedBytes || 0),
      total: sum.total + (file.size || 0)
    }),
    { done: 0, total: 0 }
  )
}
