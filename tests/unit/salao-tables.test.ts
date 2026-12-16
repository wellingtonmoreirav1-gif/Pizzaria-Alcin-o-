import { describe, expect, it } from 'vitest';
import { normalizeTableLabel, numberedTableLabels } from '@/lib/salao/tables';

describe('mesas do salão', () => {
  it('limpa espaços do nome', () => {
    expect(normalizeTableLabel('  Mesa   1 ')).toBe('Mesa 1');
    expect(normalizeTableLabel('   ')).toBe('');
  });

  it('cria mesas numeradas dentro dos limites', () => {
    expect(numberedTableLabels(1, 3)).toEqual(['Mesa 1', 'Mesa 2', 'Mesa 3']);
    expect(numberedTableLabels(10, 11, ' Varanda ')).toEqual(['Varanda 10', 'Varanda 11']);
    expect(numberedTableLabels(5, 5, '')).toEqual(['Mesa 5']);
  });

  it('recusa intervalos inválidos ou nomes longos demais', () => {
    expect(numberedTableLabels(3, 1)).toBeNull();
    expect(numberedTableLabels(0, 2)).toBeNull();
    expect(numberedTableLabels(1, 101)).toBeNull();
    expect(numberedTableLabels(1, 1000)).toBeNull();
    expect(numberedTableLabels(1.5, 3)).toBeNull();
    expect(numberedTableLabels(1, 2, 'Mesa do salão principal')).toBeNull();
  });
});
