import { exigirPerfil } from '@/auth/guard';
import { Importador } from './Importador';

export default async function Importar() {
  await exigirPerfil('RH', 'GESTAO');
  return (
    <main className="p-4">
      <h1 className="mb-3 text-lg font-semibold">Importar colaboradores</h1>
      <Importador />
    </main>
  );
}
