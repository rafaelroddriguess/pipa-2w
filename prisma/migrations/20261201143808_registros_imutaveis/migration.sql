-- Registros e auditoria nunca são apagados. Em Registro, a única alteração permitida é marcar "corrigido".
CREATE OR REPLACE FUNCTION pipa_bloqueia_registro() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Registros do prontuário não podem ser apagados';
  END IF;
  IF NEW.texto IS DISTINCT FROM OLD.texto OR NEW.tipo IS DISTINCT FROM OLD.tipo
     OR NEW."dataFato" IS DISTINCT FROM OLD."dataFato" OR NEW."colaboradorId" IS DISTINCT FROM OLD."colaboradorId"
     OR NEW."autorId" IS DISTINCT FROM OLD."autorId" OR NEW."assinaturaColaborador" IS DISTINCT FROM OLD."assinaturaColaborador"
     OR NEW.testemunhas::text IS DISTINCT FROM OLD.testemunhas::text OR (OLD.corrigido AND NOT NEW.corrigido) THEN
    RAISE EXCEPTION 'Registros do prontuário não podem ser alterados; crie uma correção';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER registro_imutavel BEFORE UPDATE OR DELETE ON "Registro"
  FOR EACH ROW EXECUTE FUNCTION pipa_bloqueia_registro();

CREATE OR REPLACE FUNCTION pipa_bloqueia_auditoria() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'A auditoria não pode ser alterada nem apagada';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER auditoria_imutavel BEFORE UPDATE OR DELETE ON "Auditoria"
  FOR EACH ROW EXECUTE FUNCTION pipa_bloqueia_auditoria();
