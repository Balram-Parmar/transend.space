import { MIME_TYPES, type CommonMimeType } from '../../shared/types'



export function getMimeType(extension: string): CommonMimeType {
    const ext = extension.toLowerCase()

    return MIME_TYPES[ext as keyof typeof MIME_TYPES]
        ?? 'application/octet-stream'
}
