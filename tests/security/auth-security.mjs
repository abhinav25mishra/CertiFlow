import { createClient } from '@supabase/supabase-js'
import assert from 'node:assert/strict'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Missing Supabase configuration.')
}

const client = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})

let passed = 0
let failed = 0

async function test(name, execute) {
  try {
    await execute()
    passed++
    console.log(`PASS: ${name}`)
  } catch (error) {
    failed++
    console.log(`FAIL: ${name}`)
    console.log(error.message)
  }
}

console.log('\n===== CERTIFLOW SECURITY TESTS =====\n')

await test('Unauthenticated session is empty', async () => {
  const { data, error } = await client.auth.getSession()
  assert.equal(error, null)
  assert.equal(data.session, null)
})

await test('Anonymous administrator verification blocked', async () => {
  const { data } = await client.rpc('is_admin')
  assert.notEqual(data, true)
})

await test('Anonymous access to admin table blocked', async () => {
  const { data, error } = await client
    .from('admin_access')
    .select('*')

  assert.ok(error || (Array.isArray(data) && data.length === 0))
})

await test('Anonymous insert permission denied', async () => {
  const { error } = await client
    .from('admin_access')
    .insert({
      singleton: false,
      user_id: '00000000-0000-0000-0000-000000000000',
    })

  assert.equal(error?.code, '42501')
})

await test('Anonymous update permission denied', async () => {
  const { error } = await client
    .from('admin_access')
    .update({ singleton: false })
    .eq('singleton', false)

  assert.equal(error?.code, '42501')
})

await test('Anonymous delete permission denied', async () => {
  const { error } = await client
    .from('admin_access')
    .delete()
    .eq('singleton', false)

  assert.equal(error?.code, '42501')
})

console.log('\n===== SECURITY TEST SUMMARY =====')
console.log(`Passed: ${passed}`)
console.log(`Failed: ${failed}`)
console.log(`Total: ${passed + failed}`)
console.log(`Overall: ${failed === 0 ? 'PASSED' : 'FAILED'}`)

process.exitCode = failed === 0 ? 0 : 1
