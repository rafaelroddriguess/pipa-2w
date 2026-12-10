-- AlterTable
ALTER TABLE "Colaborador" ADD COLUMN     "admissao" TIMESTAMP(3),
ADD COLUMN     "matricula" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Colaborador_matricula_key" ON "Colaborador"("matricula");

