/**
 * Limpa o valor de uma variável de ambiente colada no painel da hospedagem: tira espaços,
 * quebras de linha e aspas (retas ou curvas) nas pontas. Pelo celular é comum a chave vir com
 * um espaço ou entre aspas, e o Supabase a recusa ("Invalid API key"). O miolo não é alterado.
 */
export function cleanEnvValue(value: string | undefined): string {
  if (!value) return '';
  let v = value.trim();
  const quotes = /^["'“”‘’`]+|["'“”‘’`]+$/g;
  v = v.replace(quotes, '').trim();
  return v;
}
