# PROMPT — Sistema de gestão de eventos da JK Cerimonial ("JK Gestão")

> **Pasta do projeto:** `C:\Users\Felipe Souza\Documents\JK CERIMONIAL SITE\sistema` (este arquivo está nela). Abra o Claude Code **dentro de `sistema`**; todo o código do sistema fica aqui.
> O site institucional fica na pasta irmã `..\site` e é a **referência visual** (seção 3). Os dois projetos são separados: não altere nada em `..\site`, só copie de lá os arquivos de marca.
> **v3:** planejamento do evento compartilhado com o cliente, roteiro do dia e fornecedores (indicações) entram no MVP.
> **v2:** envio um a um pelo WhatsApp (sem API), site do evento com confirmação por nome e conexão com sites personalizados.
> Trabalhe **uma etapa por vez**. Ao final de cada etapa, pare, mostre funcionando e espere meu "ok".

---

## 0. Contexto

A **JK Cerimonial & Assessoria** (Jaciara Kananda, São Luís – MA) planeja e conduz casamentos, 15 anos, aniversários de 1 ano e eventos corporativos. Hoje ela controla agenda, convidados e confirmações de forma manual (WhatsApp, planilhas, papel).

**Objetivo:** um sistema próprio, com cara de aplicativo, para:
1. organizar a agenda e os eventos dela;
2. deixar o **anfitrião** (casal, debutante, família, empresa) cadastrar os convidados por um link, sem precisar criar conta;
3. enviar **convites digitais bonitos**, com a imagem do evento, e receber as **confirmações de presença** (RSVP);
4. **planejar cada evento** com o cliente: etapas, prazos e responsáveis, numa jornada que os dois acompanham;
5. manter um **catálogo de fornecedores** (fotógrafo, buffet, decoração…), indicá-los ao cliente e encaixá-los no planejamento e no roteiro do dia;
6. acompanhar tudo num painel e usar a lista no dia do evento.

**Quem usa:**

| Perfil | Como entra | O que faz |
|---|---|---|
| **Admin** (Jaciara) | e-mail + senha | Tudo: eventos, agenda, equipe, convites, relatórios |
| **Equipe** (cerimonialistas da JK) | e-mail + senha, convidada pela admin | Vê **todos os eventos na agenda** (nome, data, local) e abre os detalhes dos eventos em que está escalada: planejamento, roteiro do dia, fornecedores, check-in. Não vê valores. |
| **Parceiro de sites** (Felipe) | e-mail + senha, convidado pela admin | Vê só a lista de eventos (nome, data, anfitrião) e a aba "Site" dos eventos vinculados a ele: cola o endereço do site, copia o código, acompanha o número de confirmações. **Não vê convidados, telefones nem valores.** |
| **Anfitrião** (cliente) | **link com token** do evento, sem cadastro (opcional: código de 6 dígitos por WhatsApp/e-mail) | Cadastra e edita os próprios convidados, vê as confirmações; **acompanha a jornada do planejamento**, conclui as próprias tarefas, comenta, sugere mudanças de data; vê e escolhe os fornecedores indicados |
| **Convidado** | **link individual** do convite | Vê o convite, confirma ou recusa, informa acompanhantes |
| **Fornecedor** | **link próprio por evento**, sem cadastro | Vê só o que é dele no roteiro do dia: horário de chegada, local, contato da cerimonialista na hora, observações. Confirma "ciente". |

---

## 1. Stack e princípios

- **Next.js** (App Router) + **TypeScript** + **Tailwind CSS** (tokens da seção 3 no `tailwind.config`).
- **Supabase:** Postgres, Auth, Storage (imagens dos convites), Row Level Security, Edge Functions.
- **Hospedagem:** Vercel, com deploy automático a partir do GitHub.
- **PWA:** manifest, ícones (monograma JK), instalável no celular e no computador, funciona em tela cheia. As telas de uso no evento (check-in) precisam funcionar com conexão ruim (seção 5.7).
- **E-mail:** Resend (ou similar) para convites e lembretes por e-mail.
- **Mobile-first.** A Jaciara vai usar muito no celular, inclusive no dia do evento.
- **Multi-empresa desde o início, sem complicar.** Todas as tabelas de negócio têm `org_id`, e as regras de RLS filtram por organização. Hoje só existe a org "JK Cerimonial". Isso custa quase nada agora e permite, no futuro, oferecer o sistema a outras cerimonialistas.
- Interface em português do Brasil. Datas no formato `dd/mm/aaaa`, fuso `America/Fortaleza`, telefones no padrão brasileiro com DDD.
- Código limpo, componentizado e comentado onde a regra de negócio não for óbvia. Migrações SQL versionadas em `supabase/migrations`.

---

## 2. Escopo do MVP (o que entra agora)

1. **Agenda** — calendário (mês, semana e lista) com todos os eventos, filtros por tipo e status, e destaque visual para o dia de hoje e os próximos 7 dias.
2. **Eventos** — cadastro completo (seção 4). Ao criar, o evento entra na agenda da Jaciara e da equipe. Status:
   - `orçamento` → `contratado` → `em planejamento` → `realizado`
   - `cancelado` em qualquer momento
3. **Link do anfitrião** — gerado por evento, com token longo e impossível de adivinhar.
   - A Jaciara pode desativar e gerar outro a qualquer momento.
   - Opção de travar a lista a partir de uma data.
4. **Convidados**:
   - cadastro manual, importação por planilha (CSV/XLSX) e "colar lista" (um nome por linha);
   - agrupamento por **família/grupo**: um convite pode valer para várias pessoas;
   - campos: nome, telefone, e-mail (opcional), grupo, lado (noiva/noivo/anfitrião/empresa, opcional), faixa etária (adulto, criança 0–5, criança 6–12), observações (restrição alimentar, mobilidade).
   - **Não pedir CPF nem data de nascimento.**
5. **Convite digital** — página pública e elegante por evento (seção 5.4). Cada convidado ou grupo tem um link próprio.
6. **Envio um a um pelo WhatsApp** (sem API, sem custo), seção 5.5:
   - fila dos convidados não enviados; cada clique abre o WhatsApp do convidado com a mensagem e o link prontos, e marca "enviado";
   - também: copiar link, enviar por e-mail e um **link geral do evento** com busca por nome (seção 5.8).
7. **RSVP** — o convidado confirma ou recusa, informa quantos do grupo vão e quem são, e deixa um recado opcional.
   - Pode mudar a resposta até o prazo definido no evento.
   - Gera arquivo `.ics` "adicionar à agenda".
8. **Painel do evento** — números (convidados, enviados, confirmados, recusados, pendentes, total de pessoas, crianças); lista filtrável; exportação em CSV e PDF (lista de presença para a recepção).
9. **Check-in no dia** — lista com busca rápida e QR code (seção 5.7).
10. **Lembretes** — fila de "pendentes" no mesmo fluxo um a um, com outra mensagem padrão. O sistema avisa a Jaciara quando o prazo do RSVP estiver chegando.
11. **Site do evento (opcional, por evento)** — página simples do evento gerada pelo sistema, com confirmação por busca de nome (seção 5.8).
12. **Conexão com site personalizado** — para quando o cliente tiver um site próprio feito à parte, que confirma presença no mesmo sistema (seção 5.9).
13. **Planejamento do evento** — jornada de tarefas por fase, com prazos, responsáveis e visibilidade para o cliente (seção 5.10).
14. **Roteiro do dia** — cronograma do grande dia, minuto a minuto, ligado aos fornecedores (seção 5.11).
15. **Fornecedores** — catálogo de terceiros, indicações ao cliente e vínculo com o evento (seção 5.12).

Fica para depois (seção 8): disparo automático pela API oficial do WhatsApp, mapa de mesas, financeiro, agentes de IA.

---

## 3. Design — "JK Gestão"

**Mesma marca do site, linguagem de aplicativo.** Formal, enxuto, sem efeitos decorativos nas telas de trabalho. Os efeitos e a elegância editorial ficam no **convite**, que é a parte que o cliente vê.

**Copie do site** (`..\site\`, para `public/brand/` deste projeto):
- `assets/logo/logo-jk-verde.svg`, `logo-jk-branca.svg`, `monograma-jk-verde.svg`, `monograma-jk-branco.svg`
- `assets/favicon/*`
- os tokens de `css/tokens.css`

**Tokens (os mesmos do site):**
- papel `#F7F7F4` · `#EFEEE8` · `#E4E2D9`
- verde da logo `#0D2E1E`
- verdes de acento `#3F7D53` (forest) · `#2F6844` · `#A9C9A4` (sage)
- pinho `#16251C` / `#1F3326` para a barra lateral
- cores de status:
  - confirmado: verde `#3F7D53`
  - pendente: âmbar discreto `#B7892F`
  - recusado: terracota apagado `#B5543A`
  - cancelado: cinza `#7A837D`

Use as cores de status **sempre com ícone ou texto**, nunca só a cor.

**Tipografia:**
- **Montserrat** em toda a interface (14–15 px no corpo; números com `tabular-nums`).
- **Cormorant Garamond** só nos títulos de página, no nome do evento e no convite.

**Estrutura das telas (área administrativa):**
- **Desktop:** barra lateral em verde-pinho com o monograma e os itens Início, Agenda, Eventos, Convites, Equipe, Configurações; conteúdo em fundo papel.
- **Celular:** barra inferior com 4 ícones (Início, Agenda, Eventos, Mais) e botão flutuante "+ Novo evento".
- **Componentes:** cards brancos com borda fina `#E4E2D9` e raio 12 px; tabelas limpas que viram lista de cards no celular; badges de status; abas; modais e drawers; toasts; skeleton de carregamento; estados vazios com o monograma e uma frase gentil.
- **Botão principal:** sólido `#0D2E1E`, texto papel, raio 8 px, altura 44 px. Elevação leve no hover, **sem** o brilho animado do site.
- **Ícones:** Lucide, traço 1,5.
- **Movimento:** só microtransições (150–200 ms). Nada de cursor customizado, orbs ou granulação.

**Área do anfitrião:** mesma linguagem, mais simples e acolhedora.
- Cabeçalho com a imagem do evento.
- Título em Cormorant: "Olá, Mariana & Pedro".
- Instrução curta e uma única tarefa por tela.

**Acessibilidade:** contraste AA, foco visível, alvos de toque de pelo menos 44 px e rótulos em todos os campos.

---

## 4. Modelo de dados (Supabase)

Gere as migrações com estas tabelas (todas com `id uuid`, `org_id`, `created_at` e `updated_at`, exceto onde indicado):

- `orgs` — nome, logo, cores (preparado para multi-empresa).
- `profiles` — usuário, `org_id`, nome, telefone, papel (`admin` | `equipe` | `parceiro`).
- `events`:
  - tipo (`casamento` | `15_anos` | `1_ano` | `aniversario` | `corporativo` | `outro`), título, status
  - data, hora de início, hora de fim, local (nome, endereço, link do mapa)
  - traje, observações internas
  - serviço contratado (`assessoria` | `cerimonial` | `completo`)
  - valor (opcional, visível só para admin)
  - prazo do RSVP, limite de convidados (opcional), `cover_image_path`
- `event_hosts` — anfitriões do evento: nome, telefone, e-mail, papel (noiva, noivo, debutante, responsável, empresa).
- `event_staff` — equipe escalada (`event_id`, `profile_id`, função no dia).
- `host_links` — `event_id`, `token` (hash armazenado), ativo, `expires_at`, `locked_at`.
- `invite_templates` — `event_id`, título do convite, texto, estilo (seção 5.4), mostrar ou não a contagem regressiva, mostrar mapa, mensagem padrão do WhatsApp.
- `guest_groups` — `event_id`, nome do grupo ("Família Souza"), `max_seats`, `token` do convite, status do envio (`nao_enviado` | `enviado` | `visualizado`), `sent_at`, `viewed_at`.
- `guests` — `group_id`, `event_id`, nome, telefone, e-mail, faixa etária, lado, observações, status do RSVP (`pendente` | `confirmado` | `recusado`), `responded_at`, `checked_in_at`.
- `rsvp_responses` — histórico de cada resposta (quem, quando, o que mudou, recado).
- `event_sites` — site do evento (seção 5.8): `event_id`, `slug` único (ex.: `mariana-e-pedro`), publicado sim/não, estilo (os mesmos do convite), blocos ativados e seus conteúdos (JSON: história, programação, local, traje, presentes, galeria, recado), senha opcional, `rsvp_por_nome` sim/não, `exigir_digitos_telefone` sim/não.
- `event_site_media` — fotos da galeria do site do evento (caminho no Storage, ordem, legenda).
- `event_partners` — `event_id`, `profile_id` do parceiro (quem fez o site personalizado).
- `embed_keys` — conexão com site personalizado (seção 5.9): `event_id`, chave pública, domínios autorizados (`allowed_origins`), ativa, `last_used_at`.
- `rsvp_lookup_attempts` — tentativas de busca por nome (IP com hash, evento, data) para limitar abusos.
- `plan_templates` / `plan_template_items` — modelos de planejamento por tipo de evento (casamento, 15 anos, 1 ano, corporativo). Cada item: fase, título, descrição, **prazo relativo** (`dias_antes` do evento, ex.: 180), responsável padrão, categoria de fornecedor ligada (opcional), visível ao cliente sim/não.
- `event_phases` — fases do planejamento do evento (nome, ordem, cor).
- `event_tasks` — tarefas do evento:
  - `phase_id`, título, descrição, `due_date` e `dias_antes` (para recalcular se a data do evento mudar), `done_at`;
  - status (`a_fazer` | `em_andamento` | `aguardando_cliente` | `concluida`);
  - responsável: tipo (`jk` | `equipe` | `cliente` | `fornecedor`) + `profile_id` ou `event_supplier_id`;
  - `visible_to_host` (padrão sim), `host_can_complete` (padrão: só quando o responsável é o cliente), ordem.
- `task_comments` — comentários na tarefa (autor: admin, equipe ou anfitrião), com menção de data sugerida (`suggested_due_date`).
- `task_change_requests` — pedidos do cliente para mudar data ou descrição: valor atual, valor sugerido, motivo, status (`pendente` | `aceito` | `recusado`).
- `attachments` — arquivos por evento, tarefa ou fornecedor (contrato, orçamento, referência de decoração): caminho no Storage, nome, `visible_to_host`.
- `suppliers` — catálogo da org:
  - nome, categoria (`supplier_categories`), responsável, WhatsApp, e-mail, Instagram, site/portfólio, cidades atendidas;
  - faixa de preço e observações internas (só admin);
  - avaliação interna (1 a 5), "parceiro preferencial" sim/não, ativo.
- `supplier_categories` — fotografia, filmagem, buffet, bolo e doces, decoração, flores, som e DJ, banda, iluminação, espaço, convites, vestido e traje, beleza, transporte, segurança, outros (editável).
- `supplier_media` — até 6 fotos do portfólio por fornecedor.
- `event_suppliers` — fornecedor no evento:
  - `event_id`, `supplier_id`, categoria;
  - status (`indicado` | `escolhido_pelo_cliente` | `contratado` | `descartado`);
  - valor combinado (visível ao cliente sim/não; padrão não);
  - horário de chegada e de saída no dia, contato no dia, observações para o fornecedor, observações internas;
  - `supplier_link_token` (hash) para o link do fornecedor.
- `day_schedule_items` — roteiro do dia: horário de início e fim, título, descrição, local (cerimônia, recepção, camarim…), responsável da equipe, fornecedores envolvidos (`day_item_suppliers`), visível ao cliente, visível aos fornecedores.
- `activity_log` — auditoria simples: quem fez o quê e quando (admin, equipe, anfitrião ou convidado).

**Regras de acesso (RLS):**
- **Admin:** tudo da própria org.
- **Equipe:** só os eventos em que está escalada; não vê valores.
- **Anfitrião:** via token, vê tarefas com `visible_to_host`, conclui só as que `host_can_complete`, comenta, cria `task_change_requests`; vê fornecedores `indicado`/`escolhido`/`contratado` do evento, sem observações internas nem faixa de preço do catálogo.
- **Fornecedor:** via token, vê só os itens do roteiro em que está envolvido e os dados do evento necessários (data, endereço, contato no dia).
- **Parceiro:** só os eventos vinculados a ele (`event_partners`), e só os dados do site e os totais de confirmação.
- **Anfitrião e convidado** nunca acessam as tabelas direto. Tudo passa por **rotas do servidor / Edge Functions**, que validam o token e devolvem só o necessário daquele evento ou grupo.
- **Tokens:** 32 bytes aleatórios, em URL-safe base64; guarde só o hash.
- **Imagens:**
  - Storage privado para originais.
  - Versão pública otimizada para o convite (WebP, até 1600 px; miniatura de 400 px).

---

## 5. Fluxos e telas

### 5.1 Início (admin)
- Saudação.
- Cards dos **próximos eventos**: data em destaque, tipo, status, barra "confirmados x pendentes".
- Alertas:
  - "3 eventos com RSVP pendente a menos de 7 dias"
  - "Evento de sábado sem equipe escalada"
- **Minhas tarefas da semana**, de todos os eventos, e **pedidos dos clientes** aguardando resposta (mudança de data, fornecedor escolhido).
- Atalhos: novo evento, agenda.

### 5.2 Evento (admin)
Abas:
- **Resumo:** dados, anfitriões, equipe, status, números.
- **Convidados:** lista, grupos, importar, adicionar, filtros.
- **Convite:** editor com prévia ao vivo no celular e no desktop.
- **Planejamento:** jornada, quadro e calendário (5.10).
- **Roteiro do dia** (5.11).
- **Fornecedores** (5.12).
- **Envio:** fila do WhatsApp um a um e lembretes.
- **Site:** site do evento ou conexão com site personalizado.
- **Check-in.**
- **Atividade.**

Ações:
- "Copiar link do anfitrião" e "Enviar link ao anfitrião" (via WhatsApp, com mensagem pronta).
- "Gerar novo link".
- "Travar lista".

### 5.3 Área do anfitrião (`/a/[token]`)
1. **Boas-vindas** — imagem do evento, nome e data, e "Aqui você monta a sua lista de convidados. A JK cuida do resto."
2. **Lista** — adicionar grupo (nome do grupo, quantas pessoas, contato principal) e pessoas dentro do grupo; importar planilha ou colar lista; editar e remover até a lista ser travada.
3. **Acompanhamento** — números de confirmados, pendentes e recusados, e a lista com status (sem dados internos da JK).
4. **Aviso de privacidade** — curto, explicando para que servem os dados.

Opcional, configurável: o anfitrião pode **enviar os convites** ele mesmo, pela mesma fila de WhatsApp um a um.

### 5.4 Convite digital (`/c/[token]`) — a vitrine
É a peça mais importante do design: o convidado vê, e a cerimonialista ganha marketing a cada convite.

- **Primeira dobra:**
  - imagem do evento em tela cheia, com véu suave na cor do estilo;
  - nome do evento em Cormorant grande (ex.: "Mariana & Pedro", "Os 15 anos de Sofia");
  - frase do convite;
  - data por extenso;
  - "Olá, Família Souza" (nome do grupo).
- **Abertura:** um "envelope" que se abre ao tocar, ou uma revelação em íris, como no hero do site.
  - Uma animação só, de 1 a 1,5 s.
  - Respeitar `prefers-reduced-motion`.
- **Blocos:**
  - data e horário;
  - local, com botão "Abrir no mapa" e "Como chegar";
  - traje;
  - contagem regressiva (opcional);
  - "Adicionar à agenda" (`.ics`);
  - recado dos anfitriões (opcional).
- **RSVP:**
  - "Vou" / "Não poderei ir";
  - marcar quais pessoas do grupo vão, até `max_seats`;
  - observação (restrição alimentar);
  - recado para os anfitriões.
  - Ao confirmar: tela de agradecimento com o QR code de entrada e "Salvar convite".
- **Estilos** (a Jaciara escolhe; todos com a tipografia da marca):

| Estilo | Uso sugerido | Cor do véu e dos detalhes |
|---|---|---|
| `classico` | casamento | verde `#0D2E1E` sobre papel |
| `romantico` | casamento, 15 anos | rosé suave |
| `festa` | 15 anos, aniversário | champanhe/dourado |
| `infantil` | 1 ano | pastel claro, cantos mais arredondados |
| `corporativo` | empresa | grafite e verde, sem floreios |

- **Rodapé discreto:** monograma + "Cerimonial e assessoria: JK Cerimonial" com link para o site. É o marketing orgânico de cada convite.
- **Prévia no WhatsApp:** gere uma **imagem Open Graph dinâmica** por evento (`next/og`, 1200×630) com a foto, o nome e a data. Quando o link é colado no WhatsApp, a prévia já é o próprio convite.
- **Desempenho:** carregar rápido em 4G (imagem otimizada, nada de bibliotecas pesadas na página pública).

### 5.5 Envio um a um (WhatsApp manual) + e-mail
A demanda atual é baixa, então o envio é **manual e sem custo**, mas o mais rápido possível.

- **Mensagem padrão por evento**, editável, com variáveis: `{nome_grupo}`, `{nome_evento}`, `{data}`, `{link}`. O link pode ser o convite individual (`/c/[token]`) ou a página do site do evento.
- **Fila de envio** (tela "Envio" do evento):
  - lista dos não enviados, com filtro por lado e grupo;
  - botão grande **"Enviar"**, que abre `https://wa.me/55DDDNUMERO?text=...` (no celular abre o app; no computador, o WhatsApp Web);
  - ao voltar para o sistema, marca "enviado" e já mostra o próximo ("Próximo: Família Souza — 4 de 86");
  - atalho de teclado no computador (Enter = enviar e ir para o próximo);
  - desfazer "enviado" caso tenha clicado sem mandar.
- **Telefones:**
  - normalizados para `+55DDDNÚMERO` no cadastro;
  - inválidos ou ausentes vão para "corrigir antes de enviar" (ou "copiar link" para mandar por outro meio).
- **Lembretes:** mesma fila, filtrada em "pendentes", com a mensagem de lembrete.
- **E-mail:** envio em massa pelo Resend para quem tiver e-mail cadastrado, com o convite em HTML (imagem e botão).
- **Link geral:** para mandar uma única mensagem numa lista de transmissão ou num grupo da família, use o link do site do evento (5.8). Cada convidado encontra o próprio nome lá.
- **Registro:**
  - `sent_at` por grupo;
  - `viewed_at` quando o convidado abre o convite ou confirma pelo site (mostrar "visualizado" com ícone de olho).
- **Deixe o código preparado** para trocar o envio manual pela API oficial do WhatsApp no futuro: o envio passa por um serviço `sendInvite(group, channel)`, com o canal `whatsapp_manual` implementado agora.

### 5.6 Agenda
- Calendário mês, semana e lista; cor por tipo de evento; status no card.
- Clique abre o resumo em um drawer.
- Exportar evento para Google Agenda (`.ics`).
- Em fase posterior: assinatura do calendário (feed ICS privado).

### 5.7 Check-in (dia do evento)
- **Tela simples para o celular da equipe:**
  - busca por nome com tolerância a acentos;
  - leitura de QR code pela câmera;
  - botão grande "Chegou";
  - contador ao vivo "142 de 180".
- **Funciona sem conexão:** baixa a lista do evento ao abrir, guarda localmente (IndexedDB) e sincroniza quando a conexão voltar.
- Ao final: relatório de presença (CSV/PDF).

---

### 5.8 Site do evento (gerado pelo sistema) — `/e/[slug]`
Uma página única e elegante por evento, oferecida pela JK como **extra do pacote**. A Jaciara monta pelo sistema, sem programar.

**Editor** (aba "Site" do evento): liga e desliga blocos, preenche os textos e as fotos, e mostra uma prévia ao vivo no celular e no desktop.

**Blocos disponíveis** (todos opcionais, na ordem abaixo, arrastáveis):
1. Capa: imagem do evento, nome em Cormorant, data, contagem regressiva.
2. Nossa história / sobre o evento (texto + 1 a 3 fotos).
3. Programação: cerimônia, recepção, horários.
4. Local: endereço, mapa, "Como chegar".
5. Traje.
6. Lista de presentes: botão para link externo e/ou chave Pix (texto copiável).
7. Galeria de fotos (até 12).
8. **Confirme sua presença** (seção abaixo).
9. Recado dos anfitriões.
10. Rodapé: monograma + "Cerimonial e assessoria: JK Cerimonial" com link para o site da JK.

**Visual:** os mesmos 5 estilos do convite (clássico, romântico, festa, infantil, corporativo), com a abertura animada do convite e Open Graph dinâmico para a prévia no WhatsApp.

**Endereço:** `[domínio do sistema]/e/mariana-e-pedro`. Opcional, mais tarde: domínio próprio do cliente apontando para essa página.

**Privacidade:** senha opcional para abrir o site; `noindex` por padrão (não aparece no Google).

#### Confirmação por nome (vale para o site do evento e para o site personalizado)
1. **Busca:** o convidado digita o nome (mínimo de 3 letras). A busca ignora acentos e maiúsculas e encontra variações ("Jose" acha "José da Silva").
2. **Resultado:** mostra no máximo 5 grupos que combinam, **só com o nome do grupo e as iniciais dos integrantes** ("Família Souza — J. S., M. S. e mais 2"). Nunca mostra telefone, e-mail ou a lista completa.
3. **Confirmação de identidade** (configurável por evento): se o grupo tiver telefone, pede os **4 últimos dígitos** antes de abrir. Isso impede que alguém confirme por outra pessoa.
4. **Formulário:** o mesmo RSVP do convite individual (quem vai do grupo, restrição alimentar, recado). Grava nas mesmas tabelas: o painel não diferencia por onde veio a resposta, só registra a origem (`convite`, `site_evento`, `site_externo`).
5. **Não encontrou:** "Não encontramos seu nome. Fale com os anfitriões." e botão de WhatsApp do anfitrião (se ele permitir). **Não deixar o convidado se cadastrar sozinho** — a lista é controlada pelo anfitrião.
6. **Proteções:** limite de buscas por IP e por evento (`rsvp_lookup_attempts`); após 10 buscas sem sucesso em 10 minutos, pedir um captcha simples ou esperar.

### 5.9 Conexão com site personalizado (feito à parte)
Para quando o cliente contrata um site exclusivo, feito sob medida fora do sistema (ex.: um site de casamento feito no Claude Code), e a confirmação de presença precisa cair no JK Gestão.

**Vínculo em um passo — colar o link do site.** Na aba "Site" do evento, opção "Usar site personalizado", há um único campo: **"Endereço do site do casal"** (ex.: `https://mariana-e-pedro.com.br`). Ao salvar, o sistema:
- gera a **chave pública** do evento (`embed_keys`) e já autoriza aquele domínio;
- passa a usar esse endereço como **link padrão nas mensagens do WhatsApp** (o convidado recebe o site do casal, não o convite do sistema);
- mostra o botão **"Ver site"** no resumo do evento e no painel do anfitrião;
- exibe o **código de 2 linhas** para colar no site (forma 2 abaixo), com botão "Copiar".

Do lado do site, basta colar esse código onde a confirmação deve aparecer. Pronto: as confirmações feitas no site caem no painel da Jaciara, com a origem `site_externo`.

**Três formas de integrar** (do mais simples ao mais flexível):

1. **Link:** um botão no site do cliente leva para a página de confirmação do sistema (`/r/[chave]`), já com o estilo do evento. Zero código.
2. **Widget de 2 linhas (recomendado):**
   ```html
   <div id="jk-rsvp"></div>
   <script src="https://[sistema]/rsvp.js" data-evento="[chave]" data-cor="#0D2E1E" data-fonte="Cormorant Garamond" defer></script>
   ```
   - O script cria o iframe, ajusta a altura sozinho e aplica cor e fonte para combinar com o site.
   - Ele pode ser substituído pela versão iframe pura, se o site não aceitar scripts:
   ```html
   <iframe src="https://[sistema]/embed/rsvp/[chave]?tema=claro" style="width:100%;border:0" title="Confirme sua presença"></iframe>
   ```
   Detalhes técnicos:
   - O widget tem a busca por nome e o formulário, ajusta a altura sozinho (`postMessage` + script de 1 linha) e aceita parâmetros de cor e fonte (`?cor=0D2E1E&fonte=cormorant`) para combinar com o site.
   - Só carrega em domínio autorizado (`Content-Security-Policy: frame-ancestors`).
3. **API pública** (para sites feitos sob medida que querem o formulário com o próprio design):
   - `POST /api/public/rsvp/search` → `{ chave, nome }` → grupos encontrados (mesmo formato limitado de 5.8);
   - `POST /api/public/rsvp/verify` → `{ chave, grupo_id, digitos }` → token temporário de 15 minutos;
   - `GET  /api/public/rsvp/group` → integrantes do grupo e resposta atual (com o token temporário);
   - `POST /api/public/rsvp/submit` → resposta.

   **Regras da API:**
   - CORS só para os domínios autorizados; limite de requisições; respostas sem dados sensíveis.
   - Documentação curta em `/docs/integracao` com exemplo em JavaScript puro, que eu possa colar num site estático.

**Desativar a chave** corta o acesso na hora, sem afetar o convite individual nem o site do evento.

### 5.10 Planejamento do evento — a "jornada"
O mesmo conjunto de tarefas aparece em **três vistas**; a Jaciara alterna com abas.

**Como nasce:**
- Ao marcar o evento como `contratado`, o sistema oferece **"Criar planejamento a partir do modelo"** do tipo do evento e do serviço contratado (assessoria, cerimonial ou completo).
- As datas são calculadas a partir da data do evento (ex.: "Escolher fotógrafo — 180 dias antes").
- A Jaciara ajusta, apaga e acrescenta. Se a data do evento mudar, o sistema pergunta: "Recalcular os prazos das tarefas não concluídas?"
- Modelos editáveis em Configurações. Primeira versão dos modelos a partir dos serviços do site:
  - **Planejamento:** reunião inicial, cronograma geral, definição de orçamento;
  - **Fornecedores:** indicações, escolhas, contratos, conferência dos serviços;
  - **Visitas** (até 3): espaço, prova de traje, ensaio fotográfico;
  - **Convidados:** lista fechada, convites enviados, confirmações;
  - **Reta final:** ensaio do cortejo, roteiro do dia aprovado, reunião final com fornecedores;
  - **Grande dia** e **Encerramento.**

**Vista 1 — Jornada** (padrão; é também o que o cliente vê):
- Linha do tempo vertical, agrupada por fase, do primeiro encontro até o grande dia.
- No topo: **"Faltam 87 dias"**, barra de progresso ("64% do planejamento concluído") e o cartão **"Próximos passos"**, com as 3 tarefas mais próximas.
- Cada tarefa: título, data, responsável (avatar JK, foto do cliente ou logo/ícone do fornecedor), status, número de comentários e anexos.
- Tarefas atrasadas com marcador discreto em terracota apagado; concluídas recolhidas por fase ("5 concluídas").
- Marcos (visitas, ensaio, grande dia) com destaque: ícone maior e data por extenso.

**Vista 2 — Quadro** (para a equipe trabalhar): colunas A fazer · Em andamento · Aguardando cliente · Concluída, com arrastar e soltar. Filtros por responsável e fase.

**Vista 3 — Calendário:** tarefas do evento no calendário. Na agenda geral, opção "mostrar tarefas" para ver prazos de todos os eventos.

**Tarefa aberta (drawer):**
- descrição, data, responsável;
- fornecedor ligado (clicável);
- checklist interno (sub-itens);
- anexos;
- comentários;
- histórico;
- opção "visível ao cliente".

**Quem pode o quê:**

| Ação | Jaciara | Equipe escalada | Cliente |
|---|---|---|---|
| Ver tarefas | todas | todas do evento | só as visíveis ao cliente |
| Criar, editar, apagar, mudar datas | sim | sim | não |
| Concluir | sim | sim | só as tarefas dele |
| Comentar e anexar | sim | sim | sim |
| Pedir mudança de data ou descrição | — | — | sim (a Jaciara aceita ou recusa com um toque) |

Assim o cliente participa e acompanha tudo, mas o planejamento continua nas mãos da JK.

**Na área do anfitrião** (`/a/[token]`), nova aba **"Nosso planejamento"**:
- a jornada em versão mais leve e bonita: Cormorant nos títulos, foto do evento no topo, a contagem regressiva e "Suas tarefas" em destaque;
- ao concluir uma tarefa do cliente, uma microanimação de confirmação (selo com o monograma).

### 5.11 Roteiro do dia
- Cronograma do grande dia em blocos de horário. Exemplo:
  - 15h00 montagem
  - 17h30 noiva no camarim
  - 18h30 cerimônia
  - 18h55 cortejo
  - 20h00 entrada dos noivos na recepção
  - 21h30 bolo
  - 22h00 valsa
- Em cada bloco: local, responsável da equipe e **fornecedores envolvidos**, como chips com o ícone da categoria.
- Arrastar para reordenar; duplicar o roteiro de outro evento parecido.
- Vistas:
  - **Lista** (para editar);
  - **Linha do tempo horizontal por faixas** (cerimonial, fornecedores, convidados), para enxergar sobreposições;
  - **"Modo dia D"** no celular da equipe: o bloco atual em destaque, o próximo em contagem regressiva e um toque para marcar como realizado.
- **Compartilhar:**
  - PDF de uma página (roteiro + contatos de cada fornecedor no dia), para imprimir;
  - **link do fornecedor**: cada um vê só os blocos dele, endereço, horário de chegada e o contato da cerimonialista; ele toca em "Estou ciente", e a Jaciara vê quem confirmou.

### 5.12 Fornecedores e indicações
**Catálogo** (menu Fornecedores):
- Cards com foto do portfólio, nome, categoria, cidades, avaliação interna e selo "Parceiro preferencial".
- Filtros por categoria e cidade; busca.
- Perfil do fornecedor:
  - contatos (com botão de WhatsApp) e portfólio;
  - observações e faixa de preço internas;
  - **histórico de eventos** em que trabalhou com a JK e avaliação após cada evento ("pontual?", "recomendaria?").

**No evento — aba "Fornecedores":**
- **Grade por categoria**, com um cartão por categoria:
  - vazio: "Indicar";
  - com indicados: 2 ou 3 miniaturas;
  - com escolhido ou contratado: o logo e o selo de status.
- **Indicar:** a Jaciara escolhe de 1 a 3 fornecedores do catálogo para uma categoria e escreve uma nota curta para o cliente ("Ótima com luz natural, já fez 12 eventos conosco").
- **Vitrine de indicações para o cliente** (na área do anfitrião, aba "Fornecedores"):
  - fotos do portfólio, a nota da Jaciara, Instagram e WhatsApp;
  - botão **"Escolhemos este"**, que muda o status para `escolhido_pelo_cliente`, avisa a Jaciara e cria automaticamente a tarefa "Fechar contrato com [fornecedor]" no planejamento.
- Ao marcar como **contratado**:
  - pede horário de chegada e contato no dia;
  - oferece ligar o fornecedor às tarefas e aos blocos do roteiro da categoria (ex.: fotógrafo → "Making of", "Cerimônia", "Fotos protocolares").
- **Visibilidade:**
  - o cliente nunca vê observações internas, faixa de preço do catálogo ou avaliações;
  - o valor combinado só aparece se a Jaciara marcar.
- **Pós-evento:** pedido rápido de avaliação interna de cada fornecedor contratado, que alimenta o catálogo.

## 6. Segurança e LGPD
- Coletar só o necessário. Sem CPF e sem data de nascimento; para crianças, apenas faixa etária.
- **Aviso de privacidade** na área do anfitrião e no convite: para que servem os dados e por quanto tempo ficam guardados.
- **Retenção:** 90 dias após o evento, anonimizar telefones e e-mails dos convidados. Isso é configurável, e a admin pode exportar antes.
- **Exclusão a pedido:** função de excluir um convidado e o histórico dele.
- **Proteção dos links:**
  - links de anfitrião e convidado com token forte;
  - limite de requisições nas rotas públicas;
  - nenhum dado de outros convidados aparece no convite.
- Busca por nome com resultado limitado (iniciais), confirmação pelos 4 últimos dígitos do telefone e limite de tentativas (5.8).
- Sites de evento com `noindex` por padrão e senha opcional.
- Valores financeiros visíveis só para admin.
- Backups automáticos do Supabase ativos.

---

## 7. Etapas sequenciais

### Etapa 0 — Plano
1. Leia este prompt e os arquivos de marca do site.
2. Proponha a estrutura de pastas, as rotas e o esquema SQL completo, com as políticas RLS.
3. Liste as dúvidas que precisam de resposta da Jaciara.

**Pare e me mostre.**

### Etapa 1 — Base
- Projeto Next.js + Tailwind com os tokens; Supabase local (CLI) e remoto; migrações; seed com a org JK, um usuário admin e 3 eventos de exemplo (casamento, 15 anos, corporativo).
- Login e recuperação de senha.
- Layout do app: barra lateral no desktop, barra inferior no celular.
- PWA básico.

### Etapa 2 — Kit de componentes
- Página `/dev/componentes` com botões, inputs, select, data/hora, badges de status, cards, tabela que vira cards, abas, drawer, modal, toast, estados vazios e skeleton.

**Pare e me mostre.**

### Etapa 3 — Eventos e agenda
- CRUD de eventos, anfitriões e equipe escalada, com upload da imagem de capa.
- Agenda (mês, semana, lista) e tela de Início com alertas.

### Etapa 3B — Fornecedores
- Catálogo com categorias, fotos, filtros e perfil.
- Aba "Fornecedores" no evento com a grade por categoria, indicações e status.

### Etapa 3C — Planejamento e roteiro do dia
- Modelos de planejamento por tipo de evento (seed com a primeira versão da seção 5.10) e geração ao contratar, com prazos relativos.
- Jornada, quadro e calendário; drawer da tarefa com comentários, anexos e checklist.
- Recalcular prazos ao mudar a data do evento.
- Roteiro do dia com fornecedores nos blocos, PDF e link do fornecedor.

**Pare e me mostre um casamento completo de exemplo: planejamento gerado, 4 fornecedores ligados e roteiro do dia.**

### Etapa 4 — Convidados
- Grupos e pessoas; importação CSV/XLSX com prévia e correção de erros (telefone inválido, duplicados); colar lista; filtros; exportação CSV/PDF.

### Etapa 5 — Área do anfitrião
- Link com token, travamento da lista, acompanhamento e aviso de privacidade.
- Abas **"Nosso planejamento"** (jornada do cliente, concluir as próprias tarefas, comentar, pedir mudança de data) e **"Fornecedores"** (vitrine de indicações, "Escolhemos este").

**Pare e me mostre no celular.**

### Etapa 6 — Convite digital + RSVP
- Editor com prévia ao vivo e os 5 estilos.
- Página pública com abertura animada, RSVP, `.ics`, QR code de entrada e imagem OG dinâmica.

**Pare e me mostre os 5 estilos.**

### Etapa 7 — Envio um a um e lembretes
- Fila de envio pelo WhatsApp manual (`wa.me`) com "enviar e ir para o próximo", desfazer, atalho de teclado, mensagens padrão com variáveis e marcação de enviado e visualizado.
- Envio de e-mail em massa.
- Serviço `sendInvite` preparado para outros canais.

**Pare e me mostre o envio para 3 números de teste, no celular e no computador.**

### Etapa 8 — Site do evento e confirmação por nome
- Editor de blocos com prévia, os 5 estilos, slug, senha opcional e Open Graph.
- Confirmação por nome com os 4 últimos dígitos e limite de tentativas.
- Conexão com site personalizado: chave, domínios autorizados, link, iframe com altura automática e a API pública com documentação.
- Teste com uma página HTML simples hospedada em outro endereço (ex.: `localhost:5500`), usando o iframe e a API.

**Pare e me mostre um site de evento completo e a confirmação feita por um site externo.**

### Etapa 9 — Check-in
- Busca, QR code, modo sem conexão com sincronização, contador ao vivo e relatório.

### Etapa 10 — Painel, LGPD e acabamento
- Números por evento; retenção e anonimização (cron do Supabase); exclusão a pedido; log de atividade.
- Testes dos fluxos principais (Playwright): anfitrião cadastra → admin envia → convidado confirma pelo convite, pelo site do evento e pelo site externo → check-in.

### Etapa 11 — Publicação
- Deploy na Vercel, domínio (sugestão: `app.` ou `convite.` + domínio do site), variáveis de ambiente.
- `README.md` e um **guia de uso de uma página para a Jaciara**.

---

## 8. Próximas fases (não fazer agora — só deixar o código preparado)

**Fase 2 — operação do cerimonial**
- **Mapa de mesas:** arrastar grupos para as mesas, com contagem de lugares (vende o serviço adicional de "mapeamento de mesas").
- **Financeiro simples:** valor do contrato, parcelas, recebido e a receber.
- **Integração com o site:** o formulário de agendamento do site também cria um evento com status `orçamento` no sistema (além de abrir o WhatsApp).

**Quando a demanda crescer — WhatsApp automático**
- Trocar o envio manual pela **API oficial do WhatsApp (Meta)**: disparo para todos com um clique, imagem do evento na mensagem, status de entregue/lido e lembretes automáticos.
- Exige conta empresarial verificada, número próprio do sistema e modelos aprovados, e tem **custo por mensagem entregue**.
- **Não usar APIs não oficiais** (Z-API, Evolution e similares): violam os termos do WhatsApp e o número pode ser bloqueado.

**Fase 3 — IA**
- **Agentes** (seção 9).

---

## 9. Agentes de IA sugeridos (Fase 3, usando a API do Claude)
Cada agente **sugere**; uma pessoa confirma antes de qualquer envio ou alteração em massa.

1. **Importador de convidados** — o anfitrião cola uma lista bagunçada ("Tia Rosa e o marido, 2 filhos; Carlos (98) 9…"), manda print ou planilha. O agente separa nomes, telefones, grupos e faixa etária, e marca duplicados para revisão.
2. **Redator do convite** — gera 3 opções de texto do convite e da mensagem de WhatsApp no tom do evento (formal, romântico, divertido, corporativo).
3. **Cobrador gentil de RSVP** — identifica pendentes perto do prazo e sugere quem lembrar e quando, com mensagens variadas. Avisa a Jaciara quando a taxa de confirmação estiver baixa.
4. **Montador de cronograma e checklist** — a partir do tipo de evento, horário e serviços contratados, propõe o roteiro do dia e o checklist com prazos.
5. **Assistente de mapa de mesas** — sugere a distribuição por grupos, lados e afinidades, respeitando lugares e restrições (crianças perto dos pais, mobilidade).
6. **Briefing do dia D** — na véspera, gera um PDF de uma página para a equipe: roteiro, contatos dos fornecedores, pendências, números de convidados, observações especiais.
7. **Atendente do convidado** (depende da API oficial do WhatsApp) — responde dúvidas frequentes ("qual o endereço?", "pode levar criança?") com base nos dados do evento e passa para a Jaciara o que não souber.
8. **Pós-evento** — 2 a 3 dias depois, envia agradecimento ao anfitrião e pedido de depoimento + avaliação no Google. Com autorização, o depoimento entra no site, fechando o ciclo de marketing orgânico.

---

## 10. Checklist de aceite do MVP
- [ ] A Jaciara cria um evento com foto e o anfitrião recebe o link pelo WhatsApp em menos de 2 minutos.
- [ ] O anfitrião cadastra 50 convidados pelo celular (manual + colar lista) sem ajuda.
- [ ] Convite abre rápido no 4G, fica bonito nos 5 estilos e tem prévia correta no WhatsApp.
- [ ] RSVP com acompanhantes funciona, pode ser alterado até o prazo e aparece na hora no painel.
- [ ] Envio um a um pelo WhatsApp é rápido: "enviar → voltar → próximo" sem precisar procurar o convidado.
- [ ] Site do evento publicado em menos de 15 minutos, bonito nos 5 estilos e com prévia correta no WhatsApp.
- [ ] Convidado acha o próprio nome, confirma com os 4 dígitos e a resposta aparece na hora no painel, com a origem.
- [ ] Busca por nome não expõe a lista de convidados nem telefones.
- [ ] Colar o endereço do site do casal no evento basta para vincular: o link das mensagens muda, o código de 2 linhas aparece e a confirmação feita no site chega ao painel.
- [ ] Site externo de teste confirma presença pelo widget e pela API; um domínio não autorizado é bloqueado.
- [ ] O parceiro não consegue ver convidados nem valores.
- [ ] Contratar um evento gera o planejamento pelo modelo, com datas certas; mudar a data do evento recalcula as pendentes.
- [ ] O cliente vê a jornada, conclui as tarefas dele, comenta e pede mudança de data; a Jaciara aceita com um toque.
- [ ] O cliente escolhe um fornecedor na vitrine e a tarefa "Fechar contrato" aparece sozinha.
- [ ] O fornecedor abre o link, vê só os blocos dele no roteiro e marca "Estou ciente".
- [ ] Observações internas, faixas de preço e avaliações de fornecedores nunca aparecem para o cliente.
- [ ] Check-in funciona sem internet e sincroniza depois.
- [ ] Equipe não vê valores nem eventos em que não está escalada.
- [ ] Nenhum link público expõe dados de outros convidados.
- [ ] Contraste AA, uso confortável no celular, PWA instalável.

---

## 11. Perguntas para a Jaciara (responder antes da Etapa 3)
1. Quem envia os convites normalmente: ela, a equipe ou o próprio anfitrião?
2. Ela quer que o anfitrião veja as confirmações em tempo real?
3. Prazo padrão de RSVP (ex.: 15 dias antes)?
4. Quais informações dos convidados ela realmente usa: restrição alimentar? lado da noiva/noivo? mesa?
5. Quantas pessoas da equipe vão usar o sistema?
6. Quantos eventos e convidados por mês, em média?
7. Ela quer oferecer o site do evento como extra pago do pacote? A partir de qual serviço?
8. Ela já tem algum modelo de convite que gosta, para servir de referência aos estilos?
9. No site do evento, quais blocos os clientes dela mais pediriam (história, programação, lista de presentes, galeria)?
10. Como ela organiza o planejamento hoje? Tem uma lista de etapas e prazos padrão (ex.: "fotógrafo até 8 meses antes") que possa virar o modelo?
11. O cliente pode ver o valor combinado com cada fornecedor, ou isso fica só entre ela e o cliente fora do sistema?
12. Ela quer que os fornecedores recebam o roteiro pelo link do sistema, ou prefere mandar o PDF?
