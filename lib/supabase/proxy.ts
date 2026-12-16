import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Renova a sessão do Supabase a cada requisição e faz um redirecionamento
 * OTIMISTA do painel para o login. A autorização real acontece no servidor
 * (requireStaff) e no banco (RLS).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  // Painel, atendimento das mesas (garçom) e cozinha exigem login.
  const isAdminArea = (path.startsWith('/admin') && !path.startsWith('/admin/login')) || path.startsWith('/garcom') || path.startsWith('/cozinha');
  if (isAdminArea && !data?.claims) {
    const login = request.nextUrl.clone();
    login.pathname = '/admin/login';
    login.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(login);
  }
  return response;
}
