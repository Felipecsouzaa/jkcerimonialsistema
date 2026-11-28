# Decisões — JK Gestão

Respostas da Jaciara (seção 11 do prompt) e decisões técnicas do Felipe. Atualizado a cada etapa.
Legenda: ⏳ aguardando resposta · ✅ decidido

---

## A. Perguntas para a Jaciara (responder antes da Etapa 3)

| # | Pergunta | Resposta | Status |
|---|---|---|---|
| 1 | Quem envia os convites normalmente: ela, a equipe ou o próprio anfitrião? | | ⏳ |
| 2 | Ela quer que o anfitrião veja as confirmações em tempo real? | | ⏳ |
| 3 | Prazo padrão de RSVP (ex.: 15 dias antes)? | | ⏳ |
| 4 | Quais informações dos convidados ela realmente usa: restrição alimentar? lado da noiva/noivo? mesa? | | ⏳ |
| 5 | Quantas pessoas da equipe vão usar o sistema? | | ⏳ |
| 6 | Quantos eventos e convidados por mês, em média? | | ⏳ |
| 7 | Ela quer oferecer o site do evento como extra pago do pacote? A partir de qual serviço? | | ⏳ |
| 8 | Ela já tem algum modelo de convite que gosta, para servir de referência aos estilos? | | ⏳ |
| 9 | No site do evento, quais blocos os clientes dela mais pediriam (história, programação, lista de presentes, galeria)? | | ⏳ |
| 10 | Como ela organiza o planejamento hoje? Tem uma lista de etapas e prazos padrão (ex.: "fotógrafo até 8 meses antes") que possa virar o modelo? | | ⏳ |
| 11 | O cliente pode ver o valor combinado com cada fornecedor, ou isso fica só entre ela e o cliente fora do sistema? | | ⏳ |
| 12 | Ela quer que os fornecedores recebam o roteiro pelo link do sistema, ou prefere mandar o PDF? | | ⏳ |

Perguntas extras que apareceram no plano:

| # | Pergunta | Resposta | Status |
|---|---|---|---|
| 13 | A equipe pode editar dados do evento (horário, local, status) ou só a admin? | Provisório (Etapa 3): só a admin edita; a equipe escalada vê. Fácil de mudar. | ⏳ |
| 14 | A equipe pode cadastrar fornecedores no catálogo, ou só a admin? | | ⏳ |
| 15 | Qual WhatsApp da JK aparece como "contato da cerimonialista" no link do fornecedor: o dela ou o da pessoa escalada? | | ⏳ |

---

## B. Decisões técnicas (Felipe)

| # | Pergunta | Proposta | Status |
|---|---|---|---|
| T1 | **Supabase local precisa de Docker**, e ele não está instalado nesta máquina. Instalar o Docker Desktop, ou trabalhar só com um projeto Supabase remoto de desenvolvimento (e outro de produção na Etapa 11)? | Felipe cria o projeto remoto de desenvolvimento no painel do Supabase; sem Docker por enquanto | ✅ |
| T2 | Projeto Supabase remoto: criar um novo (nome `jk-gestao`, região São Paulo `sa-east-1`) ou já existe um? Plano gratuito ou pago (o backup automático diário só existe no Pro)? | Criar novo; plano gratuito em desenvolvimento, Pro na publicação | ⏳ |
| T3 | Domínio do sistema | `app.jkcerimonial.com.br` | ⏳ |
| T4 | Tokens que precisam ser copiados de novo (anfitrião, convidado, fornecedor): guardar o hash + o token cifrado (AES-256-GCM, chave em variável de ambiente)? A outra opção é guardar só o hash, e aí o link só aparece na hora de gerar. | Hash + cifrado (plano aprovado em 27/11/2026) | ✅ |
| T5 | Campos só da admin em tabelas separadas (`event_financials`, `supplier_private`, `event_supplier_private`, `supplier_reviews`) | Sim (plano aprovado) | ✅ |
| T6 | Equipe vê todos os eventos na agenda (só nome, data e local) pela função `agenda_events()`, e os detalhes só dos eventos em que está escalada | Sim (plano aprovado) | ✅ |
| T7 | Depois de 10 buscas por nome sem sucesso: esperar 10 minutos, em vez de captcha de terceiros | Esperar | ⏳ |
| T8 | Código de 6 dígitos do anfitrião: deixar para depois do MVP | Depois | ⏳ |
| T9 | Conta Resend e domínio de envio (ex.: `convites@jkcerimonial.com.br`, exige registros DNS) | Configurar na Etapa 7 | ⏳ |
| T10 | Repositório Git próprio em `sistema/` (o `.gitignore` da raiz já deixa a pasta de fora) e um repositório novo no GitHub (`jk-gestao`, privado) | `git init` feito em `sistema/` (branch main). Falta criar o repositório no GitHub | ✅ |
| T11 | Paradas: só nas etapas marcadas no prompt (0, 2, 3C, 5, 6, 7, 8), ou ao fim de todas? | Só nas marcadas | ⏳ |

---

## C. Notas técnicas registradas na Etapa 1

- **Next.js 16** (o "middleware" agora se chama `proxy`: `src/proxy.ts`). O modo Cache Components ficou **desligado**, porque quase toda tela depende do usuário logado ou de um token.
- **Tailwind 4:** os tokens da marca ficam no `@theme` de `src/app/globals.css`, não num `tailwind.config` (o Tailwind 4 não usa mais esse arquivo).
- **Testes do banco sem Docker:** `tests/db` roda as migrações e o seed num Postgres em memória (PGlite), com um esboço mínimo do Supabase (auth.uid, papéis, storage), e verifica as regras de RLS.
- **Texto do âmbar e da terracota:** sobre fundo claro, os textos usam tons mais escuros (`#7A5A17`, `#93412B`) para passar no AA. As cores do prompt ficam nos ícones e nas bordas.
- **Etapa 3 — capa do evento:** o navegador reduz a foto (WebP 1600 px e 400 px) e envia direto ao Storage com a sessão do usuário. Assim não há o limite de 4,5 MB da Vercel nem dependência da chave secreta. O original fica no bucket privado.
- **Etapa 3 — migração 14** foi colada à mão no SQL Editor (está na lista de `scripts/ci/bootstrap-historico.sh`).
- **Etapa 3B — migração 15** (fotos dos fornecedores) também é colada à mão no SQL Editor e está na lista do `bootstrap-historico.sh`.
- **Etapa 3B — indicações:** no máximo 3 fornecedores ativos (não descartados) por categoria em cada evento. A equipe escalada pode indicar e mudar status; valor combinado, observações internas e avaliações são só da admin.
- **Etapa 3C — link do fornecedor sem chave secreta:** `/f/<token>` chama as funções `supplier_portal` e `supplier_acknowledge` no banco (SECURITY DEFINER). Elas recebem o token, conferem o hash e devolvem só os dados daquele fornecedor. O papel anônimo continua sem acesso a tabelas.
- **Etapa 3C — PDF do roteiro:** página de impressão em A4 (`/imprimir/roteiro/<id>`). O PDF sai pelo "Salvar como PDF" do navegador; não usamos biblioteca de PDF no servidor.
- **Etapa 3C — modo dia D** fica em `/dia-d/<id>`, fora do cabeçalho do evento, para abrir direto no bloco atual no celular.
- **Etapa 3C — tarefa automática:** quando um fornecedor passa a "escolhido pelo cliente", um gatilho no banco cria a tarefa "Fechar contrato com <fornecedor>" (uma vez só).
- **Etapa 3C — migração 16 e `supabase/exemplos/casamento-completo.sql`** foram colados à mão no SQL Editor.
- **Etapa 5 — área do anfitrião sem chave secreta:** `/a/<token>` usa as funções `host_*` do banco (SECURITY DEFINER), que conferem o token (link ativo, não expirado, evento não cancelado) e só mexem naquele evento. Com a lista travada, `host_save_group`/`host_delete_group` recusam.
- **Etapa 5 — link do anfitrião:** um ativo por evento. "Gerar novo link" desativa o anterior na hora e mantém a trava. A trava por data vale a partir das 00h (horário de São Luís) do dia escolhido.
- **Etapa 5 — anexos para o cliente:** o anfitrião vê o nome dos arquivos marcados como visíveis, mas o download fica para uma etapa futura (precisa de link assinado sem login). Por ora, aparece "Peça à JK para mandar o arquivo".
- **Etapa 5 — WhatsApp da JK** na área do anfitrião: `orgs.settings.whatsapp`; se vazio, o telefone da administradora.
- **Etapa 5 — migração 17** colada à mão no SQL Editor.
- **Etapa 6 — convite por grupo sem chave secreta:** `/c/<token>` usa as funções `guest_*` do banco (SECURITY DEFINER). Cada grupo (família) tem o seu link; a resposta vale para o grupo inteiro, marcando quem vai, até o limite de lugares. A JK vê na lista: visualizado, confirmados, recusados e restrições.
- **Etapa 6 — confirmação depois do prazo:** passada a data limite, o convite continua abrindo, mas a confirmação fica fechada com o botão de WhatsApp da JK.
- **Etapa 6 — QR de entrada:** aparece depois de confirmar (conteúdo `JKG:<id do grupo>`), para o check-in da Etapa 9.
- **Etapa 6 — abertura:** envelope (aba abre, carta sobe) ou íris, cerca de 1 s. Com "reduzir movimento" do aparelho, só um esmaecer.
- **Etapa 6 — prévia no WhatsApp:** imagem 1200×630 com a capa, o nome e a data, gerada no servidor e convertida para JPEG (~70 KB) com `sharp`, porque o gerador só faz PNG (~1 MB) e não lê as capas em WebP.
- **Etapa 6 — migração 18** colada à mão no SQL Editor.
- **Etapa 7 — fila do WhatsApp:** "Enviar" abre o `wa.me` com a mensagem pronta no mesmo clique (senão o navegador bloqueia) e marca como enviado na hora; o aviso e a lista "Enviados agora" têm **Desfazer**. Enter envia e passa ao próximo (no computador). "Pular" manda o grupo para o fim da fila.
- **Etapa 7 — telefone usado:** o do contato do grupo; se não houver, o da primeira pessoa com telefone. Sem nenhum, o grupo vai para "Corrigir antes de enviar" (com "Copiar link").
- **Etapa 7 — lembretes:** mesma fila, com os grupos já enviados que ainda têm alguém sem resposta; grava `reminded_at`.
- **Etapa 7 — mensagens:** padrão do sistema enquanto a JK não editar (gravamos vazio quando o texto é igual ao padrão). Variáveis `{nome_grupo}`, `{nome_evento}`, `{data}` (por extenso) e `{link}` (convite individual; o link do site do evento entra na Etapa 8).
- **Etapa 7 — e-mail:** Resend por HTTP, em lotes de 100, com a imagem do convite e um botão. Só funciona com `RESEND_API_KEY` e `EMAIL_FROM` (domínio verificado no Resend); sem isso a tela explica o que falta.
- **Etapa 7 — serviço `sendInvite(grupo, canal)`** em `src/features/envio/send-invite.ts`: canais `whatsapp_manual`, `email` e `copia` prontos; `whatsapp_api` reservado para a API oficial.
- **Etapa 7 — sem migração:** os campos já existiam desde a migração 5.
- **Etapa 7 — mesma chave em todo lugar:** `TOKEN_ENCRYPTION_KEY` precisa ser igual no `.env.local` e na Vercel (os dois usam o mesmo banco). Com chaves diferentes, o link do convite não pode ser lido e o grupo vai para "Corrigir antes de enviar" com "Gerar novo link". O WhatsApp abre por `api.whatsapp.com/send` (o `wa.me` estragava emojis no WhatsApp Web).
