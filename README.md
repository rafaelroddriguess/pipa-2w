# PIPA – Prontuário do colaborador (piloto)

Sistema do Grupo 2W para registrar, num prontuário único por colaborador, tudo o que acontece com ele: anotações, ocorrências, advertências com assinatura na tela, suspensões, elogios, treinamentos, mudanças de posto, documentos e atestados. Usado por Gestão, RH e Fiscais, pensado para o celular.

> **Dados reais só depois da validação do Rafael.** Até lá, use apenas os dados fictícios de teste.

## O que o piloto faz

- Lista de colaboradores no estilo de conversas, com busca por nome (sem acento), código, posto e CPF (CPF só para RH e Gestão).
- Prontuário em linha do tempo, com fotos e PDFs anexados.
- Advertência e suspensão: mostra o histórico disciplinar e sugere o próximo passo; exige a assinatura do colaborador na tela ou a recusa com 2 testemunhas.
- Nada se apaga. Uma correção é um novo registro ligado ao original, que fica marcado "corrigido". O banco recusa apagar ou alterar registros e auditoria.
- Login com senha e código de 6 dígitos (app autenticador), termo de ciência no primeiro acesso, bloqueio de 15 minutos após 5 senhas erradas.
- Auditoria de toda escrita, de cada prontuário aberto e de cada anexo visto ou negado.
- Importação de colaboradores por planilha (CSV ou XLSX), com prévia e erros por linha.
- Painel do piloto: % de ocorrências registradas em até 24 h, registros por tipo na semana, fiscais ativos.
- Clientes: busca, quadro (reclamações, equipe abaixo do contratado, contratos e reajustes chegando, postos sem cliente), ficha com contato e contrato, equipe por posto e linha do tempo do cliente (reclamação, visita, elogio, orçamento, contrato, reajuste, encerramento).
- App instalável no celular (PWA). Se a conexão cair, o texto e as fotos ficam guardados no aparelho até enviar.

### Quem vê o quê

| Perfil | Lista e prontuário | Pode criar | Documento, atestado e dados pessoais | Painel | Usuários e importação |
|---|---|---|---|---|---|
| Fiscal | todos | anotação, ocorrência, advertência, elogio | não (vê só "registro restrito") | não | não |
| RH | todos | todos | sim | sim | sim |
| Gestão | todos | todos | sim | sim | sim |

Nos clientes: todos veem a ficha, a equipe e registram anotação, visita, reclamação e elogio. Só a gestão cadastra cliente, liga postos, vê datas e valor do contrato e lê ou registra orçamento, contrato, reajuste e encerramento.

## Instalar no Windows (servidor local)

1. Instale o [Docker Desktop](https://www.docker.com/products/docker-desktop/) e abra-o.
2. Copie esta pasta para o computador que será o servidor (por exemplo `C:\PIPA`).
3. Copie `.env.example` para `.env` e troque `DB_PASSWORD` por uma senha longa.
4. Abra o PowerShell na pasta e rode:
   ```powershell
   docker compose up -d --build
   ```
5. Crie o primeiro usuário de Gestão:
   ```powershell
   docker compose exec app npx tsx scripts/criar-admin.ts "Nome Completo" email@empresa.com.br "SenhaInicial2026"
   ```
6. Abra `http://localhost:3000`, entre com esse e-mail e senha, leia o QR code com um app autenticador (Google Authenticator, Microsoft Authenticator) e aceite o termo.
7. Em **Usuários**, cadastre RH e Fiscais. Em **Importar**, envie a planilha de colaboradores.

A planilha precisa das colunas **nome**, **cpf** e **função**. São opcionais: posto, telefone, data de nascimento (dd/mm/aaaa) e endereço. Os códigos COL-AAAA-NNNN são gerados na importação.

## Acesso pelo celular dos fiscais (importante)

Um servidor local só é visto dentro da rede do escritório. O fiscal no posto, usando dados móveis, **não alcança** `http://localhost:3000`. Além disso, instalar o app e usar a câmera no celular exigem **HTTPS**.

**Decisão do piloto (2026-12-01): só no escritório por enquanto.** Os fiscais registram pelo Wi-Fi do escritório:

1. No servidor, descubra o IP com `ipconfig` (por exemplo `192.168.0.20`).
2. Libere a porta 3000 no Firewall do Windows para a rede privada.
3. No celular, conectado ao Wi-Fi do escritório, abra `http://192.168.0.20:3000`.

Sem HTTPS o PIPA abre no navegador, mas não instala como aplicativo. Fotos continuam possíveis pelo botão de anexo.

Para o registro no próprio posto, há dois caminhos, sem mudar o código:

- **Túnel seguro** (por exemplo Cloudflare Tunnel): mantém o servidor no escritório e publica um endereço HTTPS. Custo zero ou baixo, mas depende do computador ligado e da internet do escritório.
- **Nuvem**: um servidor pequeno com o mesmo `docker compose`. Fica sempre no ar e o backup fica fora do escritório.

Com HTTPS ativo, mude `COOKIE_SECURE=true` no `.env` e rode `docker compose up -d` de novo.

## Backup e restauração

Backup diário recomendado, guardado **fora** do servidor (HD externo ou nuvem).

- Windows: `powershell -ExecutionPolicy Bypass -File scripts\backup.ps1` (agende no Agendador de Tarefas).
- Linux/macOS: `scripts/backup.sh [pasta]`.

Cada backup cria `backups/pipa-AAAA-MM-DD_HHMM/` com `banco.dump` e a pasta `anexos`.

Para restaurar (num servidor novo, após o passo 4): no Windows `powershell -ExecutionPolicy Bypass -File scripts\restaurar.ps1 .\backups\pipa-AAAA-MM-DD_HHMM`; no Linux/macOS `scripts/restaurar.sh backups/pipa-AAAA-MM-DD_HHMM`. A restauração **substitui** todo o banco atual. Teste uma restauração ao menos uma vez por mês, num computador de teste.

## Desenvolvimento

Requisitos: Node 22 e PostgreSQL 16.

```bash
cp .env.example .env      # ajuste DATABASE_URL
npm ci
npx prisma migrate deploy
npm run seed              # APAGA o banco e cria dados fictícios (só em teste)
npm run dev
```

Usuários de teste do seed: `gestao@`, `rh@`, `fiscal@`, `fiscal2@teste.local`, senha `Pipa2026teste`. O segredo do autenticador fica em `prisma/seed.ts`.

Testes:

```bash
npm run test:unit         # regras de negócio
npm run test:e2e          # telas, no navegador (roda o seed antes)
```

O seed se recusa a rodar sem `PIPA_PERMITIR_SEED=sim`. Nunca rode em um banco com dados reais.

## Estrutura

- `src/domain/`: regras puras (permissões, disciplina, CPF, código, importação, métricas).
- `src/data/`: acesso ao banco, anexos e auditoria.
- `src/auth/`: senha, 2 etapas e sessão.
- `src/app/`: telas e rotas.
- `prisma/`: modelo do banco e migrações (inclui os gatilhos que impedem apagar registros).
- `scripts/`: backup, restauração e criação do primeiro administrador.
