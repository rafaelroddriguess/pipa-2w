import { authenticator } from 'otplib';

authenticator.options = { window: 1 };

export const novoSegredo = () => authenticator.generateSecret();
export const uriTotp = (email: string, segredo: string) => authenticator.keyuri(email, 'PIPA 2W', segredo);
export const conferirCodigo = (segredo: string, codigo: string) =>
  authenticator.check(codigo.replace(/\s/g, ''), segredo);
export const gerarCodigo = (segredo: string) => authenticator.generate(segredo);
