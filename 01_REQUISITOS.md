# MotorLab — Requisitos técnicos (v2.1)
Documentos irmãos: `02_DESIGN_SYSTEM.md` (visual e telas) · `03_FASES.md` (ordem de construção). Este arquivo manda no **o quê**.
Regra para o agente: antes de criar tela, leia o design system; antes de implementar um RF, confira em qual fase ele entra.

## 1. Produto
Scanner e sistema de oficina para Windows, offline, vendável por licença. Conecta ao ELM327 (Bluetooth) e, futuramente, a adaptadores melhores (STN/OBDLink).
Perfis: Dono (tudo), Mecânico (diagnóstico e OS), Atendente (cadastro e OS, sem comandos).

## 2. Requisitos funcionais
### Núcleo
- RF01 Conexão: listar portas COM, conectar, reconectar, identificar adaptador (`ATI`) e protocolo, teste de qualidade do adaptador (o que ele suporta).
- RF02 Seletor de veículo: marca → modelo → ano → motor, com busca, favoritos e preenchimento por VIN quando possível.
- RF03 Cockpit ao vivo: conta-giros, velocímetro, temperatura, bateria, carga, borboleta, combustível, sonda e ajustes de mistura; layout personalizável e gráficos sobrepostos.
- RF04 Diagnóstico: códigos armazenados, pendentes e permanentes, freeze frame, monitores, gravidade, causas e roteiro de teste.
- RF05 Apagar códigos, sempre com relatório salvo antes e confirmação.
- RF06 Console AT/OBD com log completo.
- RF07 Comandos e PIDs personalizados por veículo (requisição, cabeçalho, fórmula, risco, validado).
- RF08 Reset de revisão: passo a passo no painel; comando automático só se validado no modelo.

### Carro 3D (tela de Diagnóstico)
Visual em `02_DESIGN_SYSTEM.md`, seção “Carro 3D”; construção em `03_FASES.md`, fase 5.
- RF22 Carro realista em 3D (three.js, arquivo `.glb`), aberto de frente em três quartos, referência de porte: hatch compacto como o VW Polo.
- RF23 Girar e aproximar com o mouse; botão para voltar à vista inicial.
- RF24 Pontos de falha presos ao modelo, ligados ao código (ex.: P0301 → motor; P0420 → catalisador). Clicar no ponto abre o código e vice-versa. O mapa código → ponto fica no banco.
- RF25 Modelo por veículo, com reserva por carroceria (hatch, sedã, SUV, picape). Sem modelo 3D: foto do check-in com pontos marcados à mão.

**Não desenhar o carro em SVG, CSS ou formas geométricas montadas em código: fica com cara de desenho.** Usar um modelo 3D pronto.

Origem do modelo: comprado ou de repositório com licença que permita uso comercial. Modelos de marca costumam ser “somente editorial”, o que não serve para um produto vendido. Guardar em `assets/cars/<carroceria-ou-modelo>/` com `LICENCA.md`. Para teste pessoal, um Polo serve; na versão vendida, usar hatch genérico até haver autorização. Se não houver arquivo, o agente deve pedir ao dono do projeto, nunca improvisar.

### Oficina
- RF09 Clientes e veículos (placa, VIN, km, fotos).
- RF10 Check-in: mapa de avarias sobre o desenho do carro, combustível, fotos e assinatura.
- RF11 Orçamento e ordem de serviço: peças, mão de obra, status, garantia.
- RF12 Laudo em PDF com logo da oficina, em linguagem de cliente (semáforo verde/amarelo/vermelho).
- RF13 Histórico por placa e lembretes de revisão por km e data.
- RF14 Painel da oficina: carros no pátio, OS abertas, retornos previstos.

### Diferenciais
- RF15 Raio-X do carro: mapa dos sistemas, destacando onde está a falha (módulos não acessíveis aparecem como "não suportado").
- RF16 Diagnóstico guiado: perguntas e testes por código, registrando cada resultado.
- RF17 Antes e depois: compara duas leituras e prova o reparo ao cliente.
- RF18 Laudo pré-compra com nota e alerta de códigos apagados há pouco (distância desde a limpeza e monitores incompletos).
- RF19 Saúde da bateria e do alternador pela tensão na partida e em marcha.
- RF20 Desempenho: 0–100 km/h, apenas para uso em pista.
- RF21 Assistente com IA (opcional, online, desligado por padrão, sem enviar dados do cliente).

## 3. Não funcionais
Offline; interface < 100 ms; comunicação fora da thread da tela; simulador sem carro; perda de conexão não trava; log de auditoria por usuário; senhas com hash; LGPD (consentimento, exportar e excluir dados do cliente).

## 4. Arquitetura
Electron + React + TypeScript + Tailwind; `serialport`; SQLite (`better-sqlite3`); electron-builder (.exe).
UI → IPC → serviços (OBD, Oficina, Relatórios) → repositórios → SQLite.
OBD: fila de um comando por vez, timeout, leitura até `>`. Transportes: Serial, Simulador, BLE (futuro).

## 5. Banco de dados
- SQLite, sem servidor. Criado na primeira abertura em `%APPDATA%\MotorLab\motorlab.db`.
- Versionado por migrações; backup automático diário e manual; desinstalar não apaga os dados.
- Várias máquinas (fase futura): PostgreSQL num servidor local, trocando só a camada de repositório.

Tabelas: users, customers, vehicles(customer_id, brand_id, model_id, plate, vin, km), brands, models, checkins, photos, work_orders, work_order_items, sessions(vehicle_id, work_order_id), readings, dtcs, dtc_catalog, maintenance, commands, command_log, settings, license.

## 6. Protocolo base
Início: `ATZ ATE0 ATL0 ATS0 ATH0 ATSP0 0100 ATDPN`. Tensão `ATRV`. VIN `0902`.
Modos: 01 ao vivo, 02 freeze frame, 03 códigos, 04 apagar, 07 pendentes, 09 identificação, 0A permanentes.
PIDs: 010C RPM `(256A+B)/4`; 010D km/h `A`; 0105 °C `A-40`; 0104 carga, 0111 borboleta, 012F combustível `A*100/255`; 0106/0107 mistura `A/1.28-100`.

## 7. Fontes de dados de carros
| Dado | Fonte | Observação |
|---|---|---|
| Marcas, modelos, anos | API FIPE, https://fipe.parallelum.com.br/api/v2 | Importar para o banco; há limite diário |
| VIN | NHTSA vPIC, https://vpic.nhtsa.dot.gov/api | Grátis, focado no mercado dos EUA; VIN brasileiro pode vir incompleto |
| Sinais CAN | opendbc, https://github.com/commaai/opendbc | Cobertura parcial; conferir licença |
| Esquemas e procedimentos | Doutor-IE, Simplo (assinatura), manual do proprietário | Só consulta; não copiar para dentro do produto sem licença |

Material coletado vai em `docs/carros/<marca>/<modelo>-<ano>/` com um `fonte.md` (origem, data, licença).

## 8. Segurança na escrita
Somente leitura por padrão. Antes de escrever: VIN conferido, bateria > 12 V, valor original salvo, confirmação digitada, log. Fora do escopo: odômetro, imobilizador, airbag, freios, remoção de controle de emissões.

## 9. Para vender
Licença por máquina com ativação; termo de responsabilidade; não usar logotipos de montadoras sem autorização (usar o nome em texto); revisar licenças de todas as bases; lista de adaptadores homologados.
