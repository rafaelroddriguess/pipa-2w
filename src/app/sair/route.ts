import { redirect } from 'next/navigation';
import { encerrarSessao } from '@/auth/sessao';

export async function GET() {
  await encerrarSessao();
  redirect('/login');
}
