import { X509Certificate, createHash } from 'node:crypto'
import https from 'node:https'
import { connect as tlsConnect, type PeerCertificate } from 'node:tls'
import selfsigned from 'selfsigned'

export interface TlsCredentials {
  key: string
  cert: string
  fingerprint: string
}

interface PinnedAgent {
  fingerprint: string
  agent: https.Agent
}

const PROBE_TIMEOUT_MS = 5000

export class Ssl {
  private static readonly pinned = new Map<string, PinnedAgent>()

  static async create(commonName: string): Promise<TlsCredentials> {
    const attrs = [{ name: 'commonName', value: commonName }]
    const pems = await selfsigned.generate(attrs, {
      algorithm: 'sha256',
      extensions: [
        { name: 'basicConstraints', cA: true },
        { name: 'keyUsage', digitalSignature: true, keyEncipherment: true, keyCertSign: true },
        { name: 'extKeyUsage', serverAuth: true, clientAuth: true },
        {
          name: 'subjectAltName',
          altNames: [
            { type: 2, value: 'localhost' },
            { type: 7, ip: '127.0.0.1' },
            { type: 7, ip: '::1' }
          ]
        }
      ]
    })

    return {
      key: pems.private,
      cert: pems.cert,
      fingerprint: Ssl.fingerprintOf(pems.cert)
    }
  }

  static fingerprintOf(certPem: string): string {
    return new X509Certificate(certPem).fingerprint256
  }

  static normalizeFingerprint(fingerprint: string): string {
    return fingerprint.replace(/:/g, '').toLowerCase()
  }

  static async pin(host: string, port: number, expectedFingerprint: string): Promise<https.Agent> {
    const cacheKey = `${host}:${port}`
    const expected = Ssl.normalizeFingerprint(expectedFingerprint)
    const cached = Ssl.pinned.get(cacheKey)
    if (cached && Ssl.normalizeFingerprint(cached.fingerprint) === expected) {
      return cached.agent
    }

    const cert = await Ssl.probe(host, port)
    const actual = Ssl.normalizeFingerprint(cert.fingerprint256)
    if (actual !== expected) {
      throw new Error(
        `TLS fingerprint mismatch for ${cacheKey}: expected ${expectedFingerprint}, got ${cert.fingerprint256}`
      )
    }

    if (cached) cached.agent.destroy()

    const agent = new https.Agent({
      ca: Ssl.toPem(cert.raw),
      checkServerIdentity: () => undefined,
      keepAlive: true
    })
    Ssl.pinned.set(cacheKey, { fingerprint: expectedFingerprint, agent })
    return agent
  }

  static reset(): void {
    for (const { agent } of Ssl.pinned.values()) agent.destroy()
    Ssl.pinned.clear()
  }

  private static probe(host: string, port: number): Promise<PeerCertificate> {
    return new Promise((resolve, reject) => {
      const socket = tlsConnect(
        { host, port, rejectUnauthorized: false, timeout: PROBE_TIMEOUT_MS },
        () => {
          const cert = socket.getPeerCertificate(true)
          socket.end()
          if (!cert || !cert.raw) {
            reject(new Error(`No certificate presented by ${host}:${port}`))
            return
          }
          resolve(cert)
        }
      )

      socket.once('timeout', () => {
        socket.destroy()
        reject(new Error(`TLS probe to ${host}:${port} timed out`))
      })
      socket.once('error', reject)
    })
  }

  private static toPem(raw: Buffer): string {
    const body =
      raw
        .toString('base64')
        .match(/.{1,64}/g)
        ?.join('\n') ?? ''
    return `-----BEGIN CERTIFICATE-----\n${body}\n-----END CERTIFICATE-----\n`
  }
}

export function getHash(data: string): string {
  return createHash('sha256').update(data).digest('hex')
}
