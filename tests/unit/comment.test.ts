import { describe, expect, it } from 'vitest';
import { commentSchema, zodMessages } from '@/lib/validation/checkout';

describe('comentário da página inicial', () => {
  it('aceita e limpa os espaços', () => {
    expect(commentSchema.parse({ authorName: '  Maria  ', rating: 5, comment: '  Pizza ótima, chegou quentinha!  ' })).toEqual({
      authorName: 'Maria',
      rating: 5,
      comment: 'Pizza ótima, chegou quentinha!',
    });
  });

  it('exige nome, nota de 1 a 5 e texto com tamanho razoável', () => {
    const r = commentSchema.safeParse({ authorName: 'A', rating: 0, comment: 'ok' });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(zodMessages(r.error)).toEqual(['Informe como quer ser identificado.', 'Escolha de 1 a 5 estrelas.', 'Escreva um comentário um pouco maior.']);
    }
    expect(commentSchema.safeParse({ authorName: 'Maria', rating: 6, comment: 'Muito bom!' }).success).toBe(false);
    expect(commentSchema.safeParse({ authorName: 'Maria', rating: 4.5, comment: 'Muito bom!' }).success).toBe(false);
  });

  it('limita o tamanho do nome (60) e do comentário (500)', () => {
    expect(commentSchema.safeParse({ authorName: 'M'.repeat(61), rating: 5, comment: 'Muito bom!' }).success).toBe(false);
    expect(commentSchema.safeParse({ authorName: 'Maria', rating: 5, comment: 'a'.repeat(501) }).success).toBe(false);
    expect(commentSchema.safeParse({ authorName: 'Maria', rating: 5, comment: 'a'.repeat(500) }).success).toBe(true);
  });
});
