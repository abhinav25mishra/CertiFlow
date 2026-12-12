import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
const filePath = process.argv[2]

if (!url || !key || !filePath) {
  console.error('Required configuration or test file path missing.')
  process.exit(1)
}

const supabase = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})

const bucket = supabase.storage.from(
  'generated-certificates'
)

const folder = filePath.slice(
  0,
  filePath.lastIndexOf('/')
)

const filename = filePath.slice(
  filePath.lastIndexOf('/') + 1
)

let passed = 0
let failed = 0

function check(name, condition) {
  if (condition) {
    console.log(`PASS: ${name}`)
    passed++
  } else {
    console.error(`FAIL: ${name}`)
    failed++
  }
}

function denied(error) {
  if (!error) return false

  const status = Number(
    error.statusCode ?? error.status
  )

  return [400, 401, 403, 404].includes(status)
}

console.log('')
console.log('===== CERTIFLOW DAY 4 SECURITY TESTS =====')
console.log('')

try {
  const { data: session, error: sessionError } =
    await supabase.auth.getSession()

  check(
    'No authenticated session exists',
    !sessionError && session.session === null
  )

  const admin = await supabase.rpc('is_admin')

  check(
    'Anonymous administrator access blocked',
    admin.data === false ||
    ['42501', 'PGRST202'].includes(admin.error?.code)
  )

  const certificates = await supabase
    .from('certificates')
    .select('id')
    .limit(1)

  check(
    'Anonymous certificate records inaccessible',
    certificates.error?.code === '42501' ||
    (
      !certificates.error &&
      Array.isArray(certificates.data) &&
      certificates.data.length === 0
    )
  )

  const listing = await bucket.list(folder, {
    search: filename,
    limit: 100,
  })

  check(
    'Anonymous storage listing does not expose test PDF',
    denied(listing.error) ||
    (
      !listing.error &&
      Array.isArray(listing.data) &&
      !listing.data.some(
        file => file.name === filename
      )
    )
  )

  const download = await bucket.download(filePath)

  check(
    'Anonymous PDF download blocked',
    denied(download.error) &&
    !download.data
  )

  const signed = await bucket.createSignedUrl(
    filePath,
    60
  )

  check(
    'Anonymous signed URL creation blocked',
    denied(signed.error) &&
    !signed.data?.signedUrl
  )

  const { data: publicUrl } =
    bucket.getPublicUrl(filePath)

  const response = await fetch(publicUrl.publicUrl)

  check(
    'Direct public PDF URL blocked',
    [400, 401, 403, 404].includes(response.status)
  )

  await response.body?.cancel()

} catch (error) {
  failed++
  console.error(
    'Unexpected test execution error:',
    error.message
  )
}

console.log('')
console.log('===== SECURITY TEST SUMMARY =====')
console.log(`Passed: ${passed}`)
console.log(`Failed: ${failed}`)
console.log(`Total: ${passed + failed}`)
console.log(
  `Overall: ${
    failed === 0 && passed === 7
      ? 'PASSED'
      : 'FAILED'
  }`
)

if (failed !== 0 || passed !== 7) {
  process.exitCode = 1
}
