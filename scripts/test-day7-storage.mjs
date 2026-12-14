import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
)

let passed = 0
let failed = 0

function check(label, condition) {
  console.log(`${condition ? 'PASS' : 'FAIL'}: ${label}`)
  condition ? passed++ : failed++
}

const { data, error } =
  await supabase.auth.signInWithPassword({
    email: process.env.TEST_EMAIL,
    password: process.env.TEST_PASSWORD,
  })

if (error || !data.session) {
  throw new Error('Test user authentication failed')
}

try {
  const admin = await supabase.rpc('is_admin')

  if (admin.error || admin.data !== false) {
    throw new Error('Non-admin identity verification failed')
  }

  check('Non-admin identity verified', true)

  const targets = [
    ['certificate-templates', process.env.TEST_TEMPLATE_PATH],
    ['generated-certificates', process.env.TEST_CERTIFICATE_PATH],
  ]

  for (const [bucket, path] of targets) {
    if (!path) throw new Error('Missing test file path')

    const storage = supabase.storage.from(bucket)

    const download = await storage.download(path)

    check(
      `${bucket}: direct download blocked`,
      !!download.error &&
      [400, 401, 403, 404].includes(
        Number(download.error.statusCode)
      )
    )

    const signed = await storage.createSignedUrl(path, 60)

    check(
      `${bucket}: signed URL creation blocked`,
      !!signed.error &&
      [400, 401, 403, 404].includes(
        Number(signed.error.statusCode)
      )
    )
  }
} finally {
  const result = await supabase.auth.signOut({
    scope: 'local',
  })

  check('Test session signed out', !result.error)
}

console.log('\n===== STORAGE SECURITY SUMMARY =====')
console.log(`Passed: ${passed}`)
console.log(`Failed: ${failed}`)
console.log(`Total: ${passed + failed}`)
console.log(`Overall: ${failed === 0 && passed === 6 ? 'PASSED' : 'FAILED'}`)

process.exitCode = failed === 0 && passed === 6 ? 0 : 1
