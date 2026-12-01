export type CodigoErro =
  | 'SEM_PERMISSAO'
  | 'DADOS_INVALIDOS'
  | 'ANEXO_INVALIDO'
  | 'NAO_ENCONTRADO'
  | 'JA_CORRIGIDO'
  | 'ASSINATURA';

export class ErroNegocio extends Error {
  constructor(public codigo: CodigoErro, mensagem: string) {
    super(mensagem);
  }
}
