import { exigirPerfil } from '@/auth/guard';
import { db } from '@/data/db';
import { metricasPiloto } from '@/domain/metricas';
import { ROTULO_TIPO } from '@/domain/permissoes';
import type { TipoRegistro } from '@prisma/client';

const META_PRAZO = 80;

export default async function Painel() {
  await exigirPerfil('RH', 'GESTAO');
  const agora = new Date();
  const desde = new Date(agora.getTime() - 30 * 86_400_000);
  const [registros, fiscais, colaboradores, semRegistro] = await Promise.all([
    db.registro.findMany({ where: { criadoEm: { gte: desde } }, select: { tipo: true, dataFato: true, criadoEm: true, autorId: true } }),
    db.usuario.findMany({ where: { perfil: 'FISCAL', ativo: true }, select: { id: true } }),
    db.colaborador.count(),
    db.colaborador.count({ where: { registros: { none: {} } } }),
  ]);
  const m = metricasPiloto(registros, fiscais, agora);
  const tipos = Object.entries(m.porTipoSemana) as [TipoRegistro, number][];
  const cartao = (rotulo: string, valor: string, detalhe: string, alerta = false) => (
    <div className="cartao">
      <div className="text-sm text-apagado">{rotulo}</div>
      <div className={`text-3xl font-semibold ${alerta ? 'text-alerta' : 'text-tinta'}`}>{valor}</div>
      <div className="text-xs text-apagado">{detalhe}</div>
    </div>
  );
  return (
    <main className="space-y-4 p-4">
      <h1 className="text-lg font-semibold">Painel do piloto</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <div data-testid="prazo">
          {cartao('Registrados em até 24 h', `${m.pctEm24h}%`, `meta ${META_PRAZO}% · ${m.totalPrazo} ocorrências, advertências e suspensões em 30 dias`, m.totalPrazo > 0 && m.pctEm24h < META_PRAZO)}
        </div>
        <div data-testid="fiscais">
          {cartao('Fiscais que registraram na semana', `${m.fiscaisAtivosSemana} de ${m.totalFiscais}`, 'meta: todos, toda semana', m.fiscaisAtivosSemana < m.totalFiscais)}
        </div>
        <div data-testid="sem-registro">
          {cartao('Colaboradores sem nenhum registro', `${semRegistro}`, `de ${colaboradores} no prontuário`)}
        </div>
      </div>
      <section className="cartao">
        <h2 className="mb-2 font-medium">Registros lançados nos últimos 7 dias</h2>
        {tipos.length === 0 ? (
          <p className="text-sm text-apagado">Nenhum registro na semana.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {tipos.sort((a, b) => b[1] - a[1]).map(([t, n]) => (
                <tr key={t} className="border-t border-borda first:border-0">
                  <td className="py-1.5">{ROTULO_TIPO[t]}</td>
                  <td className="py-1.5 text-right font-medium tabular-nums">{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
