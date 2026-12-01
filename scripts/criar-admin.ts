/**
 * Cria o primeiro usuário de Gestão.
 * Uso: npx tsx scripts/criar-admin.ts "Nome Completo" email@empresa.com.br "SenhaInicial2026"
 * No Docker: docker compose exec app npx tsx scripts/criar-admin.ts "Nome" email "Senha"
 */
import { PrismaClient } from '@prisma/client';
import { hashSenha, senhaForte } from '../src/auth/senha';

async function main() {
  const [nome, email, senha] = process.argv.slice(2);
  if (!nome || !email || !senha) throw new Error('Uso: criar-admin.ts "Nome" email "Senha"');
  if (!senhaForte(senha)) throw new Error('A senha precisa ter 10 caracteres ou mais, com letras e números.');
  const db = new PrismaClient();
  const u = await db.usuario.create({ data: { nome, email: email.toLowerCase(), perfil: 'GESTAO', senhaHash: await hashSenha(senha) } });
  await db.auditoria.create({ data: { usuarioId: u.id, acao: 'USUARIO_CRIADO', alvo: 'Usuario', alvoId: u.id, detalhe: { via: 'criar-admin' } } });
  console.log(`Usuário de Gestão criado: ${u.email}. No primeiro acesso ele configura as 2 etapas.`);
  await db.$disconnect();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
