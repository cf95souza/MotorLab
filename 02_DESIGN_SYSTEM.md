# MotorLab — Design system (v2.1)
Documentos irmãos: `01_REQUISITOS.md` (funções, IDs RFxx) · `03_FASES.md` (quando cada tela é feita).

## Conceito
"Bancada de box de corrida": fibra de carbono, instrumentos analógicos, vermelho de faixa de corte. Os instrumentos são o destaque; o resto é sóbrio. Não usar grade de cartões iguais estilo BI.

## Tokens
asphalt #0A0B0D · carbon #15171B · steel #2A2F37 · chrome #E8EBEF · muted #9AA3AE · redline #E10600 · amber #FFB000 (atenção) · go #2BD576 (normal) · ice #3EC8FF (dados).
Carbono: `repeating-linear-gradient(45deg,#15171B 0 4px,#101215 4px 8px)`.

## Tipografia
Saira Condensed 700 (títulos e números), Saira 400/600 (texto). Console monoespaçado. Fontes embutidas no instalador. Escala 13, 15, 18, 24, 36, 64.

## Forma
Painéis com cantos chanfrados (`clip-path`), borda steel. Botões de 44 px; o principal é vermelho com texto branco. Espaçamento múltiplo de 4.

## Componentes
Instrumento circular (arco 270°, marcações, ponteiro, zona vermelha) · luz-espia (ícone + texto) · seletor de marca em placas · mapa do carro · placa do veículo · selo de gravidade · stepper de diagnóstico · modal de escrita · console.
Estados: conectando, sem adaptador, sem dado (traço, nunca zero falso), não suportado.
Movimento: varredura dos ponteiros ao conectar; respeitar "reduzir movimento".
Ícones em SVG de traço, nunca emoji.

## Carro 3D
Funções em `01_REQUISITOS.md` (RF22 a RF25); etapa em `03_FASES.md`, fase 5.
- Pintura com reflexo (material PBR, mapa de ambiente HDRI de estúdio), vidros, pneus, faróis e sombra de contato.
- Fundo asphalt com piso quadriculado discreto. O carro ocupa cerca de 60% da largura da tela; a lista de códigos fica à direita.
- Câmera inicial: frente em três quartos, na altura dos faróis.
- Pontos: redline (crítico), amber (atenção), com rótulo em texto. Ponto selecionado aproxima a câmera.
- Falha interna: carroceria semitransparente para revelar a região.
- Carregando: silhueta e progresso. Sem WebGL: foto.

## Telas (RF em `01_REQUISITOS.md`)
1 Seletor de veículo (RF02) · 2 Cockpit (RF03) · 3 Diagnóstico e Raio-X (RF04, RF15, RF16) · 4 Garagem (RF09) · 5 Manutenção e comandos (RF07, RF08) · 6 Check-in (RF10) · 7 OS (RF11) · 8 Laudo (RF12) · 9 Painel da oficina (RF14).
Há protótipo das telas 1 a 5. Janela mínima 1280×800.
