// =============================================
// Auth Helper Functions - Frontend Integration
// Untuk handle user authentication dan company access
// =============================================

import { supabase } from '@/lib/supabase'

// =============================================
// AUTH FUNCTIONS
// =============================================

/**
 * Sign up user baru
 */
export async function signUp(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  })

  if (error) throw error
  return data
}

/**
 * Sign in user
 */
export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) throw error
  return data
}

/**
 * Sign out
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

/**
 * Get current user
 */
export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) throw error
  return user
}

/**
 * Get current session
 */
export async function getSession() {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) throw error
  return session
}

// =============================================
// COMPANY ACCESS FUNCTIONS
// =============================================

/**
 * Get semua companies yang bisa diakses user saat ini
 */
export async function getUserCompanies() {
  const user = await getCurrentUser()
  if (!user) throw new Error('User not authenticated')

  const { data, error } = await supabase
    .from('user_companies')
    .select(`
      role,
      created_at,
      company:companies (
        id,
        company_code,
        industry_type,
        created_at
      )
    `)
    .eq('user_id', user.id)

  if (error) throw error
  return data
}

/**
 * Check apakah user bisa akses company tertentu
 */
export async function canAccessCompany(companyCode: string): Promise<boolean> {
  const user = await getCurrentUser()
  if (!user) return false

  const { data, error } = await supabase
    .from('user_companies')
    .select('id')
    .eq('user_id', user.id)
    .eq('company_id', supabase.rpc('get_company_id_by_code', { code: companyCode }))
    .single()

  return !error && !!data
}

/**
 * Get user role di company tertentu
 */
export async function getUserRoleInCompany(companyCode: string): Promise<string | null> {
  const user = await getCurrentUser()
  if (!user) return null

  // First get company_id
  const { data: company } = await supabase
    .from('companies')
    .select('id')
    .eq('company_code', companyCode)
    .single()

  if (!company) return null

  const { data, error } = await supabase
    .from('user_companies')
    .select('role')
    .eq('user_id', user.id)
    .eq('company_id', company.id)
    .single()

  if (error) return null
  return data?.role || null
}

/**
 * Assign user ke company (admin only)
 * Biasanya dipanggil setelah user register pertama kali
 */
export async function assignUserToCompany(
  userId: string,
  companyCode: string,
  role: string = 'admin'
) {
  // Get company_id
  const { data: company } = await supabase
    .from('companies')
    .select('id')
    .eq('company_code', companyCode)
    .single()

  if (!company) throw new Error('Company not found')

  const { data, error } = await supabase
    .from('user_companies')
    .insert({
      user_id: userId,
      company_id: company.id,
      role
    })
    .select()
    .single()

  if (error) throw error
  return data
}

// =============================================
// INVITE SYSTEM
// =============================================

/**
 * Invite user ke company (company admin only)
 */
export async function inviteUserToCompany(
  companyCode: string,
  email: string,
  role: string = 'admin'
) {
  const user = await getCurrentUser()
  if (!user) throw new Error('Not authenticated')

  const { data: company } = await supabase
    .from('companies')
    .select('id')
    .eq('company_code', companyCode)
    .single()

  if (!company) throw new Error('Company not found')

  const { data, error } = await supabase
    .from('company_invites')
    .insert({
      company_id: company.id,
      email,
      role,
      invited_by: user.id
    })
    .select()
    .single()

  if (error) throw error

  // TODO: Send invitation email (via Supabase Edge Function atau external service)
  
  return data
}

/**
 * Get pending invites untuk user saat ini
 */
export async function getPendingInvites() {
  const user = await getCurrentUser()
  if (!user) throw new Error('Not authenticated')

  const { data, error } = await supabase
    .from('company_invites')
    .select(`
      id,
      role,
      created_at,
      expires_at,
      company:companies (
        company_code,
        industry_type,
        profile:company_profiles (
          display_name
        )
      )
    `)
    .eq('email', user.email)
    .eq('accepted', false)
    .gt('expires_at', new Date().toISOString())

  if (error) throw error
  return data
}

/**
 * Accept company invite
 */
export async function acceptInvite(inviteId: string) {
  const user = await getCurrentUser()
  if (!user) throw new Error('Not authenticated')

  // Call database function
  const { data, error } = await supabase
    .rpc('accept_company_invite', {
      p_user_id: user.id,
      p_invite_id: inviteId
    })

  if (error) throw error
  if (!data) throw new Error('Failed to accept invite')
  
  return data
}

// =============================================
// HOOKS (React/Next.js)
// =============================================

/**
 * useAuth Hook
 * Usage: const { user, session, loading } = useAuth()
 */
export function useAuth() {
  const [user, setUser] = useState<any>(null)
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Get initial session
    getSession().then((session) => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session)
        setUser(session?.user ?? null)
        setLoading(false)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  return { user, session, loading, signIn, signUp, signOut }
}

/**
 * useUserCompanies Hook
 * Usage: const { companies, loading } = useUserCompanies()
 */
export function useUserCompanies() {
  const [companies, setCompanies] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getUserCompanies()
      .then(setCompanies)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  return { companies, loading }
}

// =============================================
// AUTH MIDDLEWARE (Next.js)
// =============================================

/**
 * Middleware untuk protect routes
 * File: middleware.ts (di root project)
 */
export async function authMiddleware(request: Request) {
  const { data: { session } } = await supabase.auth.getSession()
  
  if (!session) {
    return Response.redirect(new URL('/login', request.url))
  }
  
  return Response.next()
}

/**
 * Check company access middleware
 */
export async function requireCompanyAccess(companyCode: string, request: Request) {
  const hasAccess = await canAccessCompany(companyCode)
  
  if (!hasAccess) {
    return Response.redirect(new URL('/unauthorized', request.url))
  }
  
  return Response.next()
}

// =============================================
// EXAMPLE USAGE
// =============================================

/*
// 1. Sign Up Flow
const handleSignUp = async (email: string, password: string, companyCode: string) => {
  try {
    // Register user
    const { user } = await signUp(email, password)
    
    if (user) {
      // Assign to company (biasanya dilakukan oleh system atau admin)
      await assignUserToCompany(user.id, companyCode, 'admin')
      
      alert('Registration successful! Please check your email.')
    }
  } catch (error) {
    console.error(error)
    alert(error.message)
  }
}

// 2. Sign In
const handleSignIn = async (email: string, password: string) => {
  try {
    await signIn(email, password)
    // Redirect to dashboard
    router.push('/admin')
  } catch (error) {
    alert('Login failed')
  }
}

// 3. Check Access in Component
const CompanyDashboard = ({ companyCode }: { companyCode: string }) => {
  const [hasAccess, setHasAccess] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    canAccessCompany(companyCode).then(setHasAccess).finally(() => setLoading(false))
  }, [companyCode])

  if (loading) return <div>Loading...</div>
  if (!hasAccess) return <div>Access Denied</div>

  return <div>Welcome to {companyCode} dashboard</div>
}

// 4. Get User Companies
const { companies } = useUserCompanies()

{companies.map(item => (
  <div key={item.company.id}>
    <h3>{item.company.company_code}</h3>
    <span>Role: {item.role}</span>
  </div>
))}
*/
