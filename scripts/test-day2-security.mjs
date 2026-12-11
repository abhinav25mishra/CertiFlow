import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  console.error('Missing Supabase environment configuration.')
  process.exit(1)
}

const supabase = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})

let passed = 0
let failed = 0

function assert(name, condition) {
  if (condition) {
    passed++
    console.log(`PASS: ${name}`)
  } else {
    failed++
    console.log(`FAIL: ${name}`)
  }
}

function accessDenied(error) {
  if (!error) return false

  return (
    error.code === '42501' ||
    Number(error.statusCode) === 401 ||
    Number(error.statusCode) === 403 ||
    /permission denied|row.level security|unauthorized|not authorized|forbidden/i
      .test(error.message ?? '')
  )
}

function readBlocked(result) {
  return (
    accessDenied(result.error) ||
    (
      !result.error &&
      Array.isArray(result.data) &&
      result.data.length === 0
    )
  )
}

console.log('\n===== CERTIFLOW DAY 2 SECURITY TESTS =====\n')

const { data: session, error: sessionError } =
  await supabase.auth.getSession()

assert(
  'Unauthorized client has no authenticated session',
  !sessionError && !session.session
)

const adminCheck = await supabase.rpc('is_admin')

assert(
  'Anonymous administrator verification blocked',
  accessDenied(adminCheck.error) ||
  (!adminCheck.error && adminCheck.data === false)
)

const tables = [
  'admin_access',
  'events',
  'categories',
  'certificate_templates',
  'category_templates',
]

for (const table of tables) {
  const result = await supabase
    .from(table)
    .select('*')
    .limit(1)

  assert(
    `Anonymous read access blocked: ${table}`,
    readBlocked(result)
  )
}

const bucket = supabase.storage.from(
  'certificate-templates'
)

const listResult = await bucket.list('', {
  limit: 10,
})

assert(
  'Anonymous certificate template listing blocked',
  readBlocked(listResult)
)

console.log('\n===== DAY 2 SECURITY TEST SUMMARY =====')
console.log(`Passed: ${passed}`)
console.log(`Failed: ${failed}`)
console.log(`Total: ${passed + failed}`)

console.log(
  `Overall: ${failed === 0 ? 'PASSED' : 'FAILED'}`
)

process.exitCode = failed === 0 ? 0 : 1
