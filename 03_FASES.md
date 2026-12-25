# MotorLab — Fases do projeto (v2.1)
Documentos irmãos: `01_REQUISITOS.md` (detalhe de cada RF, banco §5, segurança §8) · `02_DESIGN_SYSTEM.md` (tokens e telas).
Agente: faça uma fase por vez, marque os itens e só avance quando o aceite passar.

## Fase 0 — Descoberta
- [ ] Parear adaptador, achar porta COM, testar `ATI`, `ATZ`, `0100` no carro
- [ ] Guardar respostas reais em `fixtures/` para o simulador
Aceite: o carro responde.

## Fase 1 — Fundação
- [x] Electron + React + TS; tokens e componentes (design system)
- [x] SQLite com migrações e backup (requisitos §5); simulador
Aceite: abre na IDE e navega sem carro.

## Fase 2 — Scanner
- [x] RF01, RF03, RF06
Aceite: 10 min de leitura sem queda.

## Fase 3 — Veículos e diagnóstico
- [x] RF02 (importar marcas/modelos, §7), RF04, RF05, RF09
Aceite: diagnóstico salvo por placa.

## Fase 4 — Oficina
- [x] Usuários, RF10 a RF14
Aceite: do check-in ao laudo em PDF sem sair do app.

## Fase 5 — Diferenciais
- [x] RF15 a RF20
- [x] Carro 3D (RF22 a RF25; visual no design system, “Carro 3D”), nesta ordem:
  1. Obter o `.glb` licenciado (até ~15 MB, comprimido) *(jetta-gli.glb em assets/cars/)*
  2. Cena com luz, ambiente, sombra e câmera *(pronto)*
  3. Giro, zoom e vista inicial *(pronto)*
  4. Pontos 3D ligados aos códigos *(pronto)*
  5. Reserva: carroceria e foto *(pronto)*
Aceite do carro 3D: parece um carro real, roda a pelo menos 30 fps no PC da oficina, funciona offline e cada ponto abre o código certo.
Aceite: antes/depois e laudo pré-compra com dados reais.

## Fase 6 — Serviço e comandos
- [x] RF07, RF08 (segurança §8), primeiro no simulador
Aceite: backup, confirmação e log testados.

## Fase 7 — Produto
- [ ] Instalador .exe, licenciamento, atualização, termo, LGPD (§9)
Aceite: instala em máquina limpa; piloto em uma oficina.

## Fase 8 — Depois
- [ ] BLE, multi-máquina com PostgreSQL, RF21
