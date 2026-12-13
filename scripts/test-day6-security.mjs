import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL

const key =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error(
    'Supabase environment configuration is missing.'
  )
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

function check(label, condition) {

  if (condition) {

    passed++
    console.log(`PASS: ${label}`)

  } else {

    failed++
    console.log(`FAIL: ${label}`)

  }
}

console.log(
  '===== CERTIFLOW DAY 6 SECURITY TESTS ====='
)

const { data: sessionData, error: sessionError } =
  await supabase.auth.getSession()

check(
  'Unauthenticated session is empty',
  !sessionError && sessionData.session === null
)

const { data: admin, error: adminError } =
  await supabase.rpc('is_admin')

check(
  'Anonymous administrator verification blocked',
  !!adminError || admin === false
)

const result =
  await supabase
    .from('certificate_distributions')
    .select('id')
    .limit(1)

check(
  'Anonymous distribution history access blocked',
  !!result.error
)

const emailResult =
  await supabase
    .from('certificate_distributions')
    .select('recipient_email')
    .limit(1)

check(
  'Anonymous recipient email access blocked',
  !!emailResult.error
)

const bodyResult =
  await supabase
    .from('certificate_distributions')
    .select('email_subject,email_body')
    .limit(1)

check(
  'Anonymous email content access blocked',
  !!bodyResult.error
)

const providerResult =
  await supabase
    .from('certificate_distributions')
    .select('provider_message_id')
    .limit(1)

check(
  'Anonymous provider reference access blocked',
  !!providerResult.error
)

const pathResult =
  await supabase
    .from('certificate_distributions')
    .select('certificate_file_path')
    .limit(1)

check(
  'Anonymous storage path access blocked',
  !!pathResult.error
)

const countResult =
  await supabase
    .from('certificate_distributions')
    .select('id', {
      count: 'exact',
      head: true,
    })

check(
  'Anonymous distribution analytics access blocked',
  !!countResult.error
)

const eventsResult =
  await supabase
    .from('events')
    .select('id,name')
    .limit(1)

check(
  'Anonymous event information access blocked',
  !!eventsResult.error
)

console.log('')
console.log('===== SECURITY TEST SUMMARY =====')
console.log(`Passed: ${passed}`)
console.log(`Failed: ${failed}`)
console.log(`Total: ${passed + failed}`)
console.log(
  `Overall: ${failed === 0 ? 'PASSED' : 'FAILED'}`
)

if (failed !== 0) {
  process.exitCode = 1
}
