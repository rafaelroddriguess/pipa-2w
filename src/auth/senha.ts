import bcrypt from 'bcryptjs';

export const hashSenha = (senha: string) => bcrypt.hash(senha, 12);
export const conferirSenha = (senha: string, hash: string) => bcrypt.compare(senha, hash);

/** Mínimo de 10 caracteres, com letras e números. */
export function senhaForte(senha: string): boolean {
  return senha.length >= 10 && /[a-zA-Z]/.test(senha) && /\d/.test(senha);
}
