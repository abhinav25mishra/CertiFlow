import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  console.error('Missing Supabase configuration.')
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

function denied(error) {
  return Boolean(
    error &&
    (
      error.code === '42501' ||
      /permission denied|administrator access required|unauthorized|forbidden/i
        .test(error.message ?? '')
    )
  )
}

console.log('\n===== CERTIFLOW DAY 3 RPC SECURITY =====\n')

const { data: auth, error: authError } =
  await supabase.auth.getSession()

assert(
  'Client has no authenticated session',
  !authError && !auth.session
)

const recipients = await supabase
  .from('recipients')
  .select('id')
  .limit(1)

assert(
  'Anonymous recipient access denied',
  denied(recipients.error)
)

const imports = await supabase
  .from('recipient_imports')
  .select('id')
  .limit(1)

assert(
  'Anonymous import history access denied',
  denied(imports.error)
)

const eventId = randomUUID()

const importResult = await supabase.rpc(
  'import_recipients',
  {
    p_event_id: eventId,
    p_file_name: 'security-test.csv',
    p_file_type: 'csv',
    p_total_rows: 1,
    p_invalid_rows: 0,
    p_duplicate_rows: 0,
    p_rows: [
      {
        category_id: randomUUID(),
        full_name: 'Temporary Security Test',
        email: null,
      },
    ],
  }
)

assert(
  'Anonymous bulk import execution denied',
  denied(importResult.error)
)

const deleteResult = await supabase.rpc(
  'delete_selected_recipients',
  {
    p_event_id: eventId,
    p_recipient_ids: [randomUUID()],
  }
)

assert(
  'Anonymous bulk deletion execution denied',
  denied(deleteResult.error)
)

console.log('\n===== SECURITY TEST SUMMARY =====')
console.log(`Passed: ${passed}`)
console.log(`Failed: ${failed}`)
console.log(`Total: ${passed + failed}`)
console.log(`Overall: ${failed === 0 ? 'PASSED' : 'FAILED'}`)

process.exitCode = failed === 0 ? 0 : 1
