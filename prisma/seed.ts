/**
 * Dados FICTÍCIOS para desenvolvimento e testes. APAGA todo o banco antes de popular.
 * Nunca rode em produção: o script se recusa se PIPA_PERMITIR_SEED não for "sim".
 */
import { PrismaClient, type TipoRegistro } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { proximoCodigo } from '../src/domain/codigo';
import { hojeCivil } from '../src/domain/quadro';

export const SENHA_TESTE = 'Pipa2026teste';
export const SEGREDO_TOTP_TESTE = 'KVKFKRCPNZQUYMLXOVYDSQKJKZDTSRLD';

const db = new PrismaClient();

// gerador determinístico para dados sempre iguais
let semente = 20271;
const aleatorio = () => ((semente = (semente * 16807) % 2147483647) - 1) / 2147483646;
const escolher = <T,>(xs: T[]): T => xs[Math.floor(aleatorio() * xs.length)];

function gerarCpf(): string {
  const n = Array.from({ length: 9 }, () => Math.floor(aleatorio() * 10));
  const dv = (base: number[]) => {
    const soma = base.reduce((s, d, i) => s + d * (base.length + 1 - i), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  n.push(dv(n));
  n.push(dv(n));
  return n.join('');
}

const NOMES = ['José', 'Maria', 'Francisco', 'Ana', 'Antônio', 'Francisca', 'Carlos', 'Juliana', 'Paulo', 'Márcia',
  'Pedro', 'Aline', 'Lucas', 'Sandra', 'Luiz', 'Patrícia', 'Marcos', 'Fernanda', 'Rafael', 'Camila', 'Raimundo',
  'Adriana', 'Daniel', 'Vanessa', 'João', 'Cláudia', 'Rodrigo', 'Simone', 'Sebastião', 'Edna'];
const SOBRENOMES = ['Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Ferreira', 'Costa', 'Rodrigues',
  'Almeida', 'Nascimento', 'Carvalho', 'Araújo', 'Ribeiro', 'Gomes', 'Barbosa', 'Rocha', 'Dias', 'Moreira', 'Cardoso'];
const FUNCOES = ['Auxiliar de serviços gerais', 'Zelador', 'Recepcionista', 'Vigia', 'Controlador de acesso'];
const POSTOS = ['Condomínio Aurora', 'Edifício Central Park', 'Clínica Bem Viver', 'Escola Monte Verde'];

const TEXTOS: Partial<Record<TipoRegistro, string[]>> = {
  ANOTACAO: ['Orientado sobre o uso correto dos produtos de limpeza.', 'Solicitou troca de escala para o turno da manhã.', 'Visita de rotina ao posto, sem pendências.'],
  OCORRENCIA: ['Encontrado sem uniforme completo no início do turno.', 'Chegou 40 minutos atrasado sem aviso prévio.', 'Ausentou-se do posto por 30 minutos sem comunicar a supervisão.'],
  ADVERTENCIA: ['Advertido por uso incompleto do uniforme, já orientado anteriormente.', 'Advertido por atraso reincidente sem justificativa.'],
  ELOGIO: ['Síndico elogiou o atendimento e a organização da portaria.', 'Agiu com rapidez ao comunicar vazamento na garagem.'],
  TREINAMENTO: ['Concluiu integração e orientação sobre limites da função.', 'Treinamento de uso de EPI concluído.'],
  ATESTADO: ['Atestado médico de 2 dias entregue ao RH.'],
  DOCUMENTO: ['Cópia do contrato de trabalho arquivada.'],
};

async function main() {
  if (process.env.PIPA_PERMITIR_SEED !== 'sim') {
    throw new Error('Seed bloqueado. Ele APAGA o banco. Rode com PIPA_PERMITIR_SEED=sim apenas em ambiente de teste.');
  }
  // TRUNCATE não dispara os gatilhos de linha que impedem apagar registros
  await db.$executeRawUnsafe(
    'TRUNCATE "Auditoria", "Anexo", "RegistroCliente", "ClientePosto", "Cliente", "Registro", "Colaborador", "Sessao", "Usuario" RESTART IDENTITY CASCADE',
  );

  const senhaHash = await bcrypt.hash(SENHA_TESTE, 4);
  const agora = new Date();
  const hoje = hojeCivil(agora);
  const base = { senhaHash, totpSecret: SEGREDO_TOTP_TESTE, totpAtivo: true, termoAceitoEm: agora };
  const gestao = await db.usuario.create({ data: { ...base, nome: 'Gestão Teste', email: 'gestao@teste.local', perfil: 'GESTAO' } });
  const rh = await db.usuario.create({ data: { ...base, nome: 'RH Teste', email: 'rh@teste.local', perfil: 'RH' } });
  const fiscal = await db.usuario.create({ data: { ...base, nome: 'Fiscal Teste', email: 'fiscal@teste.local', perfil: 'FISCAL' } });
  const fiscal2 = await db.usuario.create({ data: { ...base, nome: 'Fiscal Dois', email: 'fiscal2@teste.local', perfil: 'FISCAL' } });
  await db.usuario.create({ data: { nome: 'Novo Usuário', email: 'novo@teste.local', perfil: 'FISCAL', senhaHash } });

  let ultimo: string | null = null;
  const usados = new Set<string>();
  for (let i = 0; i < 90; i++) {
    let nome = `${escolher(NOMES)} ${escolher(SOBRENOMES)} ${escolher(SOBRENOMES)}`;
    while (usados.has(nome)) nome = `${escolher(NOMES)} ${escolher(SOBRENOMES)} ${escolher(SOBRENOMES)}`;
    usados.add(nome);
    ultimo = proximoCodigo(2027, ultimo);
    const c = await db.colaborador.create({
      data: {
        codigo: ultimo,
        nome,
        nomeBusca: nome.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase(),
        cpf: gerarCpf(),
        telefone: `(11) 9${Math.floor(1000 + aleatorio() * 8999)}-${Math.floor(1000 + aleatorio() * 8999)}`,
        funcao: escolher(FUNCOES),
        posto: POSTOS[i % POSTOS.length],
        // alguns casos fixos para o quadro da tela inicial
        ...(i === 0 && { dataNascimento: new Date(Date.UTC(1988, hoje.getUTCMonth(), hoje.getUTCDate())) }),
        ...(i === 1 && { situacao: 'Afastado' }),
        ...(i === 2 && { admissao: new Date(hoje.getTime() - 20 * 86400000), situacao: 'Em experiência' }),
        ...(i === 3 && { situacao: 'Aviso prévio' }),
      },
    });
    const quantos = Math.floor(aleatorio() * 4);
    for (let k = 0; k < quantos; k++) {
      const tipo = escolher(Object.keys(TEXTOS) as TipoRegistro[]);
      const autor = ['ATESTADO', 'DOCUMENTO', 'TREINAMENTO'].includes(tipo) ? rh : escolher([fiscal, fiscal2, gestao]);
      const dataFato = new Date(agora.getTime() - Math.floor(aleatorio() * 60) * 86400000 - 3600000);
      await db.registro.create({
        data: {
          colaboradorId: c.id,
          autorId: autor.id,
          tipo,
          dataFato,
          texto: escolher(TEXTOS[tipo]!),
          criadoEm: new Date(dataFato.getTime() + Math.floor(aleatorio() * 48) * 3600000),
          recusouAssinar: tipo === 'ADVERTENCIA',
          testemunhas: tipo === 'ADVERTENCIA' ? [{ nome: 'Testemunha Um', assinatura: '' }, { nome: 'Testemunha Dois', assinatura: '' }] : undefined,
        },
      });
    }
  }

  // Clientes: dois com cadastro; "Edifício Central Park" e "Escola Monte Verde" ficam sem cliente.
  const dia = (n: number) => new Date(hoje.getTime() + n * 86400000);
  const aurora = await db.cliente.create({
    data: {
      nome: 'Condomínio Aurora', nomeBusca: 'condominio aurora', razaoSocial: 'Condomínio Residencial Aurora',
      cnpj: '11222333000181', contatoNome: 'Marta, síndica', contatoTelefone: '(47) 99999-0000',
      efetivoContratado: 30, inicioContrato: dia(-700), fimContrato: dia(30), proximoReajuste: dia(45), valorMensalCentavos: 9_850_000,
      postos: { create: [{ nome: 'Condomínio Aurora', nomeBusca: 'condominio aurora' }] },
    },
  });
  await db.cliente.create({
    data: {
      nome: 'Clínica Bem Viver', nomeBusca: 'clinica bem viver', situacao: 'Ativo',
      postos: { create: [{ nome: 'Clínica Bem Viver', nomeBusca: 'clinica bem viver' }] },
    },
  });
  await db.registroCliente.create({
    data: { clienteId: aurora.id, autorId: gestao.id, tipo: 'CONTRATO', dataFato: new Date(agora.getTime() - 700 * 86400000), texto: 'Contrato assinado: 30 postos, vigência de 24 meses.' },
  });
  await db.registroCliente.create({
    data: { clienteId: aurora.id, autorId: fiscal.id, tipo: 'RECLAMACAO', dataFato: new Date(agora.getTime() - 3 * 86400000), texto: 'Síndica relatou portaria sem atendente às 14h.' },
  });
  console.log('Seed concluído: 5 usuários, 90 colaboradores e 2 clientes fictícios.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
