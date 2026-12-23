import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const settings = { N: 131072, maxmem: 256 * 1024 * 1024 }
export async function hash(password) {
  const salt = randomBytes(16).toString('hex')
  const key = await derive(password, salt, 64, settings)
  return salt + ':' + key.toString('hex')
}
export async function verify(password, encoded) {
  const [salt, digest] = encoded.split(':')
  return timingSafeEqual(await derive(password, salt, 64, settings), Buffer.from(digest, 'hex'))
}
