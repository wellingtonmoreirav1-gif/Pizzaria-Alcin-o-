import { describe, expect, it } from 'vitest';
import { cleanEnvValue } from '@/lib/validation/env-value';

describe('cleanEnvValue (chave colada no painel pelo celular)', () => {
  it('tira espaços, quebras de linha e aspas nas pontas', () => {
    expect(cleanEnvValue('  sb_secret_abc123\n')).toBe('sb_secret_abc123');
    expect(cleanEnvValue('"sb_secret_abc123"')).toBe('sb_secret_abc123');
    expect(cleanEnvValue('“sb_secret_abc123” ')).toBe('sb_secret_abc123');
    expect(cleanEnvValue("'eyJhbGciOi.x.y'")).toBe('eyJhbGciOi.x.y');
  });
  it('não mexe no miolo nem em valores limpos', () => {
    expect(cleanEnvValue('https://abc.supabase.co')).toBe('https://abc.supabase.co');
    expect(cleanEnvValue('a b')).toBe('a b');
  });
  it('vazio ou ausente vira texto vazio', () => {
    expect(cleanEnvValue(undefined)).toBe('');
    expect(cleanEnvValue('   ')).toBe('');
  });
});
