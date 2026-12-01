import { createAdminClient } from '@/lib/supabase/admin';
import { getSessionUser } from '@/lib/auth/session';
import { commentSchema, zodMessages } from '@/lib/validation/checkout';
import { isSameOrigin, jsonError, readJson } from '@/lib/http/request';
import { reportError } from '@/lib/observability/report';

/** Um comentário por cliente a cada 24 horas (evita repetição e abuso). */
const WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Comentário de cliente LOGADO, enviado pela página inicial. Fica pendente até a moderação
 * da equipe (Painel → Avaliações) e não é marcado como compra verificada (não tem pedido).
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError(403, 'FORBIDDEN_ORIGIN', 'Origem não permitida.');
  const user = await getSessionUser().catch(() => null);
  if (!user) return jsonError(401, 'LOGIN_REQUIRED', 'Entre na sua conta para comentar.');
  const parsed = commentSchema.safeParse(await readJson(request).catch(() => null));
  if (!parsed.success) return jsonError(422, 'VALIDATION', zodMessages(parsed.error).join(' '));

  const admin = createAdminClient();
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const recent = await admin.from('reviews').select('id', { count: 'exact', head: true }).eq('customer_id', user.id).gte('created_at', since);
  if (recent.error) {
    reportError('reviews.recent', recent.error);
    return jsonError(503, 'UNAVAILABLE', 'Não foi possível enviar o comentário agora.');
  }
  if ((recent.count ?? 0) > 0) return jsonError(429, 'TOO_SOON', 'Você já comentou hoje. Obrigado! Volte amanhã para comentar de novo.');

  const { error } = await admin.from('reviews').insert({
    order_id: null,
    customer_id: user.id,
    author_name: parsed.data.authorName,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
    is_verified: false,
    status: 'pending',
  });
  if (error) {
    reportError('reviews.insert', error);
    return jsonError(503, 'UNAVAILABLE', 'Não foi possível enviar o comentário agora.');
  }
  return Response.json({ ok: true }, { status: 201 });
}
