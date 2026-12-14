import { createClient } from '@supabase/supabase-js'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

process.umask(0o077)

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
)

const { error } = await supabase.auth.signInWithPassword({
  email: process.env.TEST_EMAIL,
  password: process.env.TEST_PASSWORD
})

assert.equal(error, null)

const root = join(
  homedir(), 'CertiFlow-Backups',
  'storage-' + new Date().toISOString().replace(/[:.]/g, '-')
)

const manifest = []

async function backup(bucket, prefix = '') {
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase.storage
      .from(bucket)
      .list(prefix, {
        limit: 100,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      })

    assert.equal(error, null)

    for (const item of data) {
      assert.ok(item.name !== '.' && item.name !== '..')
      assert.ok(!/[\/\\]/.test(item.name))

      const path = prefix ? `${prefix}/${item.name}` : item.name

      if (item.id === null) {
        await backup(bucket, path)
        continue
      }

      const { data: blob, error } = await supabase.storage
        .from(bucket).download(path)

      assert.equal(error, null)

      const bytes = Buffer.from(await blob.arrayBuffer())
      await mkdir(join(root, bucket, prefix), { recursive: true })
      await writeFile(join(root, bucket, path), bytes, { mode: 0o600 })

      manifest.push({
        bucket, path,
        size: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      })
    }

    if (data.length < 100) break
  }
}

try {
  const { data: admin, error } = await supabase.rpc('is_admin')
  assert.equal(error, null)
  assert.equal(admin, true)

  await mkdir(root, { recursive: true })

  for (const bucket of [
    'certificate-templates',
    'generated-certificates'
  ]) {
    await backup(bucket)
    console.log('PASS:', bucket,
      manifest.filter(item => item.bucket === bucket).length,
      'files')
  }

  await writeFile(
    join(root, 'manifest.json'),
    JSON.stringify(manifest, null, 2)
  )

  console.log('Overall: PASSED')
  console.log('Backup location:', root)
} finally {
  await supabase.auth.signOut()
}
