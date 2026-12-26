# Análise Funcional e Engenharia Reversa — Car Scanner ELM OBD2 (`com.ovz.carscanner` v2.1.3)

> **Objetivo:** Mapear todas as funcionalidades (gratuitas e pagas/Pro) do aplicativo Car Scanner a partir da análise estática do APK (`com.ovz.carscanner_2.1.3-42001003_minAPI21(arm64-v8a)(nodpi)_apkmirror.com (1).apk`), descrevendo **como cada uma funciona** e **o que podemos melhorar no MotorLab**, que será o **software oficial para computador (Windows) entregue junto com o leitor OBDII, sem mensalidade e sem anúncios**.

---

## 1. Resumo Técnico do APK Analisado

- **Tecnologia base:** .NET MAUI (C#) compilado com AOT para Android (`CarScannerMaui.dll`, `CarScannerMaui.Droid.dll`, `libaot-CarScannerMaui.dll.so`), utilizando `Plugin.BLE`, `Plugin.InAppBilling`, `Plugin.AdMob` e `MathParser.org-mXparser` para avaliação de fórmulas de PIDs.
- **Bancos embutidos no app:**
  - `brands.db` e bases de códigos de falha (`dtcdb.*.db`) para dezenas de montadoras (OBDII genérico, VAG, BMW, Mercedes-Benz, Toyota, Hyundai/Kia, Ford, GM, Fiat, Alfa Romeo, PSA, Renault, Nissan, Honda, Mazda, Mitsubishi, Subaru, Suzuki, Volvo, Chery, Haval, Chrysler, etc.).
  - Módulos específicos de codificação/serviço (VAG MQB/PQ26/PQ35/MLB, Renault/Dacia, Hyundai/Kia, Toyota, BMW, Nissan, PSA, GM, Haval, Mitsubishi).
- **Modelo de monetização do Car Scanner:**
  - **Versão Free:** exibe anúncios (AdMob) e impõe travas (ex.: máximo de 2 parâmetros no gravador de dados, 3 codificações no total, apenas 3 páginas no CarPlay/Android Auto, Mode 06 bloqueado como `[ONLY IN PRO]`).
  - **Versão Pro:** desbloqueia limites e remove anúncios via assinatura (1m, 3m, 6m, 1a) ou compra vitalícia (`Lifetime`).
- **Diferencial estratégico do MotorLab:**
  - Software oficial para **PC (Windows)** entregue **junto com o leitor OBDII** — **sem mensalidade, sem travas artificiais e sem anúncios**.
  - Foco em **tela grande (desktop)**, **clareza visual (3D + semáforo)**, **histórico por veículo/placa**, **laudos em PDF** e **segurança em comandos de escrita**.

---

## 2. Mapa Completo de Funcionalidades

### 2.1 Conexão, Adaptador e Perfis de Veículo

| Funcionalidade | Status no Car Scanner | Descrição de como funciona | O que podemos melhorar no MotorLab |
|---|---|---|---|
| **Conexão Bluetooth / BLE / Wi-Fi + Teste de Adaptador** (`BTDeviceSelectorPage`, `BTLEDeviceSelectorPage`, `SettingsConnection*`, `ConnectionSettingsTester`) | Free (com opções avançadas nas configurações) | Descobre adaptadores pareados (Bluetooth Clássico, BLE), envia sequência de inicialização ELM327 (`ATZ`, `ATE0`, etc.), permite ajustar otimizações de polling, compatibilidade e testa se o adaptador suporta comandos/protocolos básicos ou se é clone limitado. | No PC, além de Bluetooth/COM, oferecer **detecção automática de porta COM**, **teste visual de qualidade/latência do adaptador** (taxa de quadros/segundo, suporte a `AT` avançado, aviso claro de adaptador genérico lento) e **reconexão automática silenciosa** sem travar a interface. |
| **Seleção de Perfil de Conexão / Marca e Modelo** (`ProfileSelectorPage`, `BrandSelectorPage`, `SettingsVehicleOptions`) | Free | O usuário escolhe a montadora e o perfil específico (ex.: VAG MQB, Renault, Toyota, OBDII padrão). Isso define cabeçalhos CAN, PIDs estendidos e módulos de ECU que o app vai consultar. | No MotorLab, preencher **automaticamente por VIN (`0902`)** quando disponível, manter favoritos/recentes por placa e exibir **quais módulos realmente responderam** (Raio-X), sem obrigar o usuário a adivinhar perfis técnicos. |
| **Minha Garagem (`My cars` / `SettingsGarage`)** | Free | Permite cadastrar múltiplos veículos (nome, perfil, parâmetros básicos como tanque/odômetro/peso) para alternar entre perfis sem reconfigurar tudo. | Transformar em **cadastro completo por placa/VIN/cliente**, com histórico de sessões, quilometragem, fotos, laudos anteriores e lembretes de manutenção. |
| **Modo Demonstração (`Demo`)** | Free | Simula um carro conectado com dados fictícios para o usuário testar dashboards e menus sem estar no veículo. | Manter o **Simulador offline integrado** no MotorLab com cenários selecionáveis (marcha lenta, aceleração, carro com falha P0301/P0420, bateria fraca) para treinamento e demonstração comercial do leitor. |

---

### 2.2 Painéis, Telemetria ao Vivo e Consumo

| Funcionalidade | Status no Car Scanner | Descrição de como funciona | O que podemos melhorar no MotorLab |
|---|---|---|---|
| **Dashboard Personalizável e Templates** (`DashboardXamlPage`, `DashboardTemplateSelectorPage`, `DashboardItemEditorPage`) | Free (com mais liberdade/itens no Pro) | Tela com múltiplas páginas arrastáveis contendo mostradores (ponteiros circulares, barras, números digitais, gráficos). Permite editar cor, fonte, tamanho, transparência, imagem de fundo, tema (CarScanner/Dark/Light) e reordenar itens. | Em tela de PC, oferecer **layouts pré-prontos por objetivo** (Bancada/Oficina, Análise de Injeção, Elétrica/Bateria, Pista) com grade responsiva, **arrastar e soltar** fluido com mouse, e **sem limite de widgets ou páginas**. |
| **HUD — Heads-up Display** (`Dashboard_HudMode`) | Pro / Limitado em alguns modos | Espelha a tela do painel para projetar os números no para-brisa do carro à noite. | Como o MotorLab é para PC/notebook, em vez de espelhamento de para-brisa, criar um **Modo Bancada / Tela Cheia de Alto Contraste** (números gigantes para leitura à distância no capô do carro) e **Modo Dual-Screen** (painel no monitor principal + detalhes técnicos no secundário). |
| **Live Data (Dados ao Vivo) e Gráficos Combinados** (`LiveDataChartPage`, `CombinedChartPage`, `LiveDataChartView`) | Free (com limites em sobreposição/exportação) | Lista sensores em tempo real e permite plotar em gráfico de linha contínuo (incluindo múltiplos sensores sobrepostos em um mesmo gráfico para comparar correlações, como RPM × Sonda Lambda × MAP). | Aproveitar o monitor grande para **comparação multi-eixo com cursor sincronizado**, zoom com scroll do mouse, **marcadores de evento** (ex.: "ligou A/C", "pisou fundo") e **sobreposição "Antes vs. Depois do reparo"** na mesma tela. |
| **Todos os Sensores (`AllSensorsPage`)** | Free | Exibe uma lista em tempo real de todos os PIDs suportados pelo veículo/perfil selecionado com valor instantâneo, mínimo, máximo e unidade. | Adicionar **busca instantânea**, filtro por **sistema** (Motor, Ar, Combustível, Elétrica, Transmissão), destaque automático de **valores fora da faixa normal** e fixação (pin) dos favoritos no topo. |
| **CarPlay / Android Auto (`CarPlayManager`)** | Free (até **3 páginas**); **Pro** (páginas ilimitadas) | Projeta páginas do Dashboard na multimídia do carro (bloqueando ações perigosas como Coding e DTC em movimento). | Não aplicável diretamente ao PC, mas podemos oferecer **Painel Web Local (LAN)** opcional para o mecânico acompanhar os dados no celular enquanto testa dentro do carro com o notebook na bancada. |
| **Cálculo e Calibração de Consumo de Combustível** (`SettingsFuelRate`, `SettingsFuelCalibration`) | Free | Calcula consumo instantâneo e médio (L/100km ou km/L) usando MAF, MAP ou fluxo de bicos, permitindo calibrar o fator de correção conforme o abastecimento real. | Incluir **perfil de combustível brasileiro (Gasolina / Etanol / Flex / Diesel)**, estimativa de **relação ar/combustível (AFR/Lambda)** e detecção de consumo anômalo por falha de sonda/bico/termostática. |
| **Alertas Customizados (`CustomAlertPage`)** | Free / Avançado | Permite configurar alertas sonoros/visuais (inclui vários áudios em `res/raw/`, como bips e sirenes) quando um sensor passa de um limite (ex.: temperatura > 105 °C). | Criar **regras de alerta inteligentes de oficina** (ex.: superaquecimento, queda de tensão abaixo de 12,2 V, mistura pobre prolongada) com notificação discreta no Windows e registro automático na linha do tempo da sessão. |

---

### 2.3 Diagnóstico, Falhas, Emissões e Saúde do Veículo

| Funcionalidade | Status no Car Scanner | Descrição de como funciona | O que podemos melhorar no MotorLab |
|---|---|---|---|
| **Leitura e Limpeza de Códigos de Falha — DTC** (`DTCv2Page`, `DTCWizardStartPage/SetupPage/ResultsPage`) | Free | Lê DTCs armazenados (Modo 03), pendentes (Modo 07) e permanentes (Modo 0A) de múltiplas ECUs; exibe descrição do banco interno e permite apagar códigos (Modo 04). | **Grande diferencial do MotorLab:**<br>1. **Carro 3D interativo** destacando o componente da falha.<br>2. **Sempre salvar relatório/backup automático antes de apagar DTCs** (exigência de segurança).<br>3. **Diagnóstico guiado** (perguntas e testes passo a passo por código) e **linguagem clara para o cliente** (semáforo verde/amarelo/vermelho). |
| **Freeze Frame (Quadro Congelado)** (`FreezeFramePage`) | Free (com detalhes extras/exportação no Pro) | Lê o Modo 02: fotografia exata dos sensores (RPM, carga, temperatura, velocidade, trims de combustível) no momento em que a falha foi gravada. | Exibir o Freeze Frame em **card comparativo** lado a lado com os valores atuais em marcha lenta e destacar automaticamente o que estava anormal no instante da falha. |
| **Testes de Emissões (`Emission tests` / Readiness Monitors)** (`EcoTestPage`) | Free | Consulta o PID `0101` (status da luz MIL e monitores de emissões: catalisador, sonda O2, EVAP, misfire, EGR) indicando quais estão prontos (`Ready`) ou incompletos (`Incomplete`). | Integrar diretamente ao **Laudo Pré-Compra**: se a distância desde a limpeza (`PID 0131`) for baixa ou houver monitores incompletos, gerar **alerta automático de "códigos apagados recentemente"** para evitar golpes na compra de usados. |
| **Noncontinuous Monitors — Mode 06** (`Mode06Page`) | **Pro** (`[ONLY IN PRO]`) | Lê o Modo 06 (SAE J1979): resultados detalhados de testes internos de monitoramento não contínuo (ex.: contagem de falhas de ignição por cilindro antes mesmo de acender a luz da injeção, eficiência do catalisador com valor mínimo/atual/máximo). | Disponibilizar **100% liberado no MotorLab**, traduzindo os `MID`/`TID` técnicos para **barras visuais de margem de aprovação** (quanto falta para falhar), facilitando detectar problemas intermitentes antes da luz de anomalia acender. |
| **Identificadores da ECU (`ECU identifiers`)** (`EcuInfoPage`) | Free | Lê o Modo 09: VIN (`0902`), Calibration ID (`0904`), CVN (`0906`), nome da ECU e contadores de uso (IPT). | Exibir em **ficha técnica completa do veículo** com verificação automática de divergência de VIN entre ECUs e uso direto para preencher o cadastro e o laudo PDF. |
| **Viagens / Ciclos de Condução (`TripsPage` / `DriveCyclesV2`)** | Free | Registra viagens individuais com distância, tempo, velocidade média, consumo e estatísticas do trajeto. | Converter em **Sessões de Teste de Rodagem**, vinculando cada teste de rua a uma Ordem de Serviço ou placa específica, com resumo de comportamento térmico e de mistura. |

---

### 2.4 Gravação de Dados, Exportação e Testes de Desempenho

| Funcionalidade | Status no Car Scanner | Descrição de como funciona | O que podemos melhorar no MotorLab |
|---|---|---|---|
| **Data Recorder (Gravação e Reprodução de Telemetria)** (`DataRecorder`, `DataRecorderFilesListPage`, `DataRecorderMultiChartPage`, `DataRecorderMapWithChartPage`) | **Limitado no Free** (máx. **2 parâmetros** selecionáveis); **Pro** (parâmetros ilimitados e exportação completa) | Grava sessões de sensores em formato binário próprio (`.brc`) junto com GPS opcional e DTCs. Permite abrir depois e visualizar em gráficos separados, gráfico único ou **mapa GPS + gráfico sincronizado**. | Liberar **parâmetros ilimitados**, salvar direto no **SQLite por placa/sessão**, permitir **reprodução com linha do tempo (player)** e **comparação lado a lado ("Antes e Depois do reparo")** para provar o conserto ao cliente. |
| **Exportação de Dados (`BRC`, `CSV #1`, `CSV #2`, `CSV #3`, Relatórios)** | Parcialmente **Pro** | Converte gravações `.brc` em 3 formatos de CSV (vertical, horizontal, horizontal preenchendo lacunas) e exporta relatórios por e-mail/compartilhamento. | No PC, gerar **Laudo em PDF profissional** (com logo da oficina, semáforo de saúde, gráficos e assinatura) + exportação em **CSV/JSON** em um clique direto para pasta do computador. |
| **Testes de Aceleração (`Acceleration tests` / `SpeedTestPage`)** | Free (com histórico/visualizador) | Mede tempos de 0–100 km/h, 0–60 mph, 400m (1/4 de milha) e retomadas usando velocidade OBD2 + GPS, salvando resultados para comparação. | Manter como **Teste de Desempenho (apenas uso em pista)** com aviso explícito de segurança, gráfico de curva de potência/velocidade × RPM e comparação entre passadas. |
| **ABRP — A Better Routeplanner (`CarScannerMaui.ABRP`)** | Free / Integrado para EVs | Envia telemetria em tempo real (SoC da bateria, potência, temperatura) de carros elétricos para o app/serviço ABRP planejar paradas de recarga. | Em um software de oficina/PC, focar em **módulo de Diagnóstico de Bateria / Alternador (12V)** e, futuramente, **saúde de bateria HV (SoH)** para híbridos e elétricos. |

---

### 2.5 Recursos Avançados: Coding, Serviço, PIDs Customizados e Terminal

| Funcionalidade | Status no Car Scanner | Descrição de como funciona | O que podemos melhorar no MotorLab |
|---|---|---|---|
| **Coding & Service (Codificações e Rotinas de Serviço)** (`CodingListPageV2`, `LongCodingPage`, `CodingServiceProcedurePage`, `Coding.DB.*`) | **Limitado no Free** (máx. **3 codificações**); **Pro** (ilimitado) | Executa funções de serviço e codificação UDS/Mode 22/Long Coding específicas por plataforma (ex.: VAG MQB/PQ26/MLB, Renault, Hyundai/Kia, Toyota, Nissan, GM): reset de revisão, abertura de pinça de freio traseiro (EPB) para troca de pastilhas, regeneração de DPF, calibração de borboleta, aprendizado de TPMS, ativação de funções ocultas (VIM, luzes, alarme, CarPlay sem fio em MIB3). | **Área crítica de segurança:**<br>No MotorLab, manter **somente leitura por padrão** e aplicar o **Write Guard obrigatório**:<br>1. Conferir VIN + tensão da bateria > 12 V.<br>2. Salvar backup automático do valor original antes de qualquer escrita.<br>3. Exigir confirmação digitada + log de auditoria.<br>4. Guiar o usuário com **passo a passo claro** (e bloquear itens fora de escopo como odômetro, airbag, imobilizador e emissões). |
| **Backup e Restauração de Coding (`CodingBackupPage`, `SettingsBackupPage`)** | **Pro** / Essencial para Coding | Faz backup completo de Long Coding e adaptações de módulos (ex.: MQB) antes de alterações, salvando histórico (`coding.bak`) para restauração. | Tornar o **backup pré-escrita 100% automático e obrigatório** (não opcional!), armazenado no SQLite com data, usuário, VIN e opção de restauração em 1 clique. |
| **PIDs Customizados (`CustomPIDEditor`, `PIDScanner`)** | Free / Avançado | Permite criar novos PIDs informando comando OBD, cabeçalho CAN, fórmula matemática (via `mXparser`) e unidade, além de um scanner para descobrir PIDs respondidos pela ECU. | Já previsto no MotorLab (RF07): incluir **validador de fórmula ao vivo no simulador**, classificação de risco (leitura vs. escrita) e importação/exportação de pacotes de PIDs da comunidade/fábrica. |
| **Codificações Customizadas (`CustomCodingEditor`, `SettingsCustomCodingsListPage`)** | Pro / Avançado | Permite ao usuário avançado criar suas próprias sequências hexadecimais de codificação. | Manter apenas para perfil **Dono/Avançado**, protegido por senha/perfil e Write Guard, com simulação prévia antes de enviar ao veículo. |
| **Terminal AT/OBD (`Terminal`)** | Free | Console direto para digitar comandos `AT` (ELM327) e comandos `OBD/UDS` brutos e ver a resposta hexadecimal da ECU. | No PC, oferecer **Terminal com autocomplete de comandos AT/OBD**, botão de copiar sessão inteira, **decodificador hexadecimal inline** e log persistente para suporte técnico. |

---

## 3. Conclusão e Direcionamento para o MotorLab

Como o **MotorLab** será o **software oficial de computador entregue junto com o leitor OBDII (sem mensalidade)**:

1. **Tudo que o Car Scanner trava no Pro (Mode 06, gravação ilimitada, exportação, coding/serviço, sem anúncios) deve vir 100% liberado no MotorLab.** Isso já cria um argumento de venda imediato frente a apps de celular com assinatura.
2. **Vantagens exclusivas do MotorLab que o Car Scanner não tem:**
   - **Visualização 3D do veículo** ligada aos códigos de falha (compreensão imediata para o usuário e cliente).
   - **Gestão de Oficina integrada** (clientes, veículos por placa, check-in, OS, histórico e **Laudo em PDF** com semáforo).
   - **Laudo Pré-Compra automático** (cruzando Mode 01/distância pós-limpeza + monitores de emissão).
   - **Comparativo Antes & Depois** nativo para comprovar reparos.
   - **Write Guard rígido** (bateria > 12 V, backup automático obrigatório, log de auditoria) para evitar danos em módulos durante rotinas de serviço.
3. **O que vale trazer do Car Scanner para o backlog futuro do MotorLab (pós-estabilização):**
   - **Teste de qualidade do adaptador** na tela de conexão (para validar se o leitor é genuíno/rápido e diagnosticar problemas de cabo/Bluetooth).
   - **Modo 06 visual** (margens de aprovação dos monitores não contínuos) integrado ao Diagnóstico.
   - **Rotinas de serviço guiadas por plataforma** (ex.: abertura de pinça EPB, reset de revisão, regeneração de DPF, calibração de borboleta) com backup automático obrigatório.
