-- CreateEnum
CREATE TYPE "TipoRegistroCliente" AS ENUM ('ANOTACAO', 'VISITA', 'RECLAMACAO', 'ELOGIO', 'ORCAMENTO', 'CONTRATO', 'REAJUSTE', 'ENCERRAMENTO');

-- DropForeignKey
ALTER TABLE "Anexo" DROP CONSTRAINT "Anexo_registroId_fkey";

-- AlterTable
ALTER TABLE "Anexo" ADD COLUMN     "registroClienteId" TEXT,
ALTER COLUMN "registroId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Cliente" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "nomeBusca" TEXT NOT NULL,
    "razaoSocial" TEXT,
    "cnpj" TEXT,
    "endereco" TEXT,
    "contatoNome" TEXT,
    "contatoTelefone" TEXT,
    "contatoEmail" TEXT,
    "situacao" TEXT NOT NULL DEFAULT 'Ativo',
    "efetivoContratado" INTEGER,
    "inicioContrato" TIMESTAMP(3),
    "fimContrato" TIMESTAMP(3),
    "proximoReajuste" TIMESTAMP(3),
    "valorMensalCentavos" INTEGER,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientePosto" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "nomeBusca" TEXT NOT NULL,

    CONSTRAINT "ClientePosto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegistroCliente" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "autorId" TEXT NOT NULL,
    "tipo" "TipoRegistroCliente" NOT NULL,
    "dataFato" TIMESTAMP(3) NOT NULL,
    "texto" TEXT NOT NULL,
    "corrigeId" TEXT,
    "corrigido" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RegistroCliente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Cliente_cnpj_key" ON "Cliente"("cnpj");

-- CreateIndex
CREATE INDEX "Cliente_nomeBusca_idx" ON "Cliente"("nomeBusca");

-- CreateIndex
CREATE UNIQUE INDEX "ClientePosto_nomeBusca_key" ON "ClientePosto"("nomeBusca");

-- CreateIndex
CREATE INDEX "ClientePosto_clienteId_idx" ON "ClientePosto"("clienteId");

-- CreateIndex
CREATE UNIQUE INDEX "RegistroCliente_corrigeId_key" ON "RegistroCliente"("corrigeId");

-- CreateIndex
CREATE INDEX "RegistroCliente_clienteId_dataFato_idx" ON "RegistroCliente"("clienteId", "dataFato");

-- AddForeignKey
ALTER TABLE "Anexo" ADD CONSTRAINT "Anexo_registroId_fkey" FOREIGN KEY ("registroId") REFERENCES "Registro"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anexo" ADD CONSTRAINT "Anexo_registroClienteId_fkey" FOREIGN KEY ("registroClienteId") REFERENCES "RegistroCliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientePosto" ADD CONSTRAINT "ClientePosto_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistroCliente" ADD CONSTRAINT "RegistroCliente_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistroCliente" ADD CONSTRAINT "RegistroCliente_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistroCliente" ADD CONSTRAINT "RegistroCliente_corrigeId_fkey" FOREIGN KEY ("corrigeId") REFERENCES "RegistroCliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Cada anexo pertence a um registro de colaborador OU a um registro de cliente.
ALTER TABLE "Anexo" ADD CONSTRAINT "Anexo_um_dono" CHECK (("registroId" IS NULL) <> ("registroClienteId" IS NULL));

-- Registros do cliente seguem a mesma regra do prontuário: nunca apagados; só podem ser marcados como corrigidos.
CREATE OR REPLACE FUNCTION pipa_bloqueia_registro_cliente() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Registros do cliente não podem ser apagados';
  END IF;
  IF NEW.texto IS DISTINCT FROM OLD.texto OR NEW.tipo IS DISTINCT FROM OLD.tipo
     OR NEW."dataFato" IS DISTINCT FROM OLD."dataFato" OR NEW."clienteId" IS DISTINCT FROM OLD."clienteId"
     OR NEW."autorId" IS DISTINCT FROM OLD."autorId" OR (OLD.corrigido AND NOT NEW.corrigido) THEN
    RAISE EXCEPTION 'Registros do cliente não podem ser alterados; crie uma correção';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER registro_cliente_imutavel BEFORE UPDATE OR DELETE ON "RegistroCliente"
  FOR EACH ROW EXECUTE FUNCTION pipa_bloqueia_registro_cliente();
