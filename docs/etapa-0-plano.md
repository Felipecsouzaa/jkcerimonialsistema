# Etapa 0 — Plano do JK Gestão

> Proposta para aprovação do Felipe. Nada de código ainda.
> Esquema SQL completo, com RLS: [`esquema-proposto.sql`](esquema-proposto.sql). Na Etapa 1 ele é quebrado em migrações (uma por mudança) em `supabase/migrations`.
> Perguntas abertas: [`../DECISOES.md`](../DECISOES.md).

---

## 1. Stack e bibliotecas

| Necessidade | Escolha | Por quê |
|---|---|---|
| App | Next.js 15 (App Router) + TypeScript estrito + Tailwind 4 | pedido no prompt |
| Banco/Auth/Storage | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) | pedido |
| Datas | `date-fns` + `@date-fns/tz` (fuso `America/Fortaleza`) | leve, sem Moment |
| Formulários | `react-hook-form` + `zod` (mesmo schema no cliente e no servidor) | validação única |
| Ícones | `lucide-react` (`strokeWidth={1.5}` num wrapper `<Icon>`) | pedido |
| Arrastar e soltar | `@dnd-kit/core` + `@dnd-kit/sortable` | quadro, roteiro, blocos do site |
| Calendário | componente próprio (mês/semana/lista) com date-fns | FullCalendar é pesado e difícil de estilizar com a marca |
| Planilhas | `papaparse` (CSV) + `read-excel-file` (XLSX) | o pacote `xlsx` do npm está desatualizado e com alertas de segurança |
| Telefones | `libphonenumber-js` (metadata mínima) | normalizar `+55DDDNÚMERO` |
| PDF | `@react-pdf/renderer` no servidor | lista de presença, roteiro, relatório |
| QR code | `qrcode` (gerar) + `BarcodeDetector` nativo com fallback `jsqr` (ler) | sem biblioteca pesada no celular |
| Offline (check-in) | `idb-keyval` + service worker próprio | IndexedDB simples |
| Imagens | `sharp` em rota do servidor → WebP 1600 px + miniatura 400 px | pedido |
| OG dinâmico | `next/og` | pedido |
| E-mail | Resend (`resend` + `@react-email/components`) | pedido |
| Testes | Vitest (unidades: telefone, busca por nome, tokens, mensagens) + Playwright (fluxos) | pedido |
| Lint | ESLint (config do Next) + Prettier | `npm run lint`, `npm run typecheck` |

Páginas públicas (convite, site do evento, widget) **não carregam** dnd-kit, react-hook-form nem nada do app: só HTML + CSS + um pouco de JS próprio, para abrir rápido no 4G.

---

## 2. Estrutura de pastas

```
sistema/
├─ CLAUDE.md · PROMPT_SISTEMA_JK.md · DECISOES.md · README.md
├─ .env.example                      # nomes das variáveis (sem valores)
├─ docs/                             # este plano, guia da Jaciara, integração
├─ public/
│  ├─ brand/                         # copiados de ../site (logos, monogramas, favicons)
│  ├─ manifest.webmanifest · sw.js   # PWA
│  └─ rsvp.js                        # widget de 2 linhas (gerado no build a partir de src/widget)
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/                    # 0001_extensoes.sql, 0002_orgs_profiles.sql, ...
│  └─ seed.sql                       # org JK, admin, 3 eventos, categorias, modelos de planejamento
├─ src/
│  ├─ app/
│  │  ├─ (auth)/                     # login, recuperar e redefinir senha
│  │  ├─ (app)/                      # área logada: layout com barra lateral / barra inferior
│  │  ├─ (publico)/                  # anfitrião, convite, site, fornecedor, embed, docs
│  │  ├─ api/                        # rotas do servidor (públicas e internas)
│  │  └─ dev/componentes/            # kit de componentes (só fora de produção)
│  ├─ components/
│  │  ├─ ui/                         # Button, Input, Select, DateTime, Badge, Card, DataTable, Tabs, Drawer, Modal, Toast, Empty, Skeleton
│  │  ├─ layout/                     # Sidebar, BottomNav, Fab, PageHeader
│  │  └─ convite/                    # estilos e blocos do convite e do site (sem dependências pesadas)
│  ├─ features/                      # uma pasta por domínio: eventos, agenda, convidados, envio,
│  │                                 # planejamento, roteiro, fornecedores, site, checkin, anfitriao
│  │                                 # (cada uma com actions.ts, queries.ts, schemas.ts, componentes)
│  ├─ lib/
│  │  ├─ supabase/                   # client.ts (browser), server.ts (com cookies), admin.ts (service role, só servidor)
│  │  ├─ public-access/              # resolveHostToken, resolveGuestToken, resolveSupplierToken, resolveEmbedKey
│  │  ├─ tokens.ts                   # gerar 32 bytes base64url, hash SHA-256, cifrar/decifrar
│  │  ├─ phone.ts · names.ts         # normalização de telefone; busca sem acento
│  │  ├─ dates.ts                    # formatação dd/mm/aaaa no fuso America/Fortaleza
│  │  ├─ rate-limit.ts               # limite por IP com hash, guardado no Postgres
│  │  ├─ ics.ts · og.ts · pdf/
│  │  └─ send/                       # sendInvite(group, channel) + canais (whatsapp_manual, email)
│  ├─ widget/                        # fonte do rsvp.js
│  └─ types/database.ts              # gerado pelo `supabase gen types`
└─ tests/ (unit/ · e2e/)
```

---

## 3. Rotas

### Área logada (`(app)`, exige login)

| Rota | Quem | Tela |
|---|---|---|
| `/inicio` | admin, equipe | saudação, próximos eventos, alertas, minhas tarefas da semana, pedidos dos clientes |
| `/agenda` | admin, equipe | mês · semana · lista, filtros, "mostrar tarefas", drawer de resumo |
| `/eventos` · `/eventos/novo` | admin (equipe só lista os seus) | lista e cadastro |
| `/eventos/[id]` | admin, equipe escalada | abas: `resumo`, `convidados`, `convite`, `planejamento`, `roteiro`, `fornecedores`, `envio`, `site`, `checkin`, `atividade` (cada aba é uma sub-rota, p. ex. `/eventos/[id]/envio`) |
| `/eventos/[id]/roteiro/dia-d` | admin, equipe | modo dia D no celular |
| `/convites` | admin | visão geral de envio/confirmação de todos os eventos ativos |
| `/fornecedores` · `/fornecedores/[id]` | admin (equipe só leitura, sem dados internos) | catálogo e perfil |
| `/equipe` | admin | convidar e gerenciar equipe e parceiros |
| `/configuracoes` | admin | organização, modelos de planejamento, categorias de fornecedor, privacidade/retenção |
| `/parceiro` · `/parceiro/[id]` | parceiro | lista de eventos vinculados e aba "Site" |

O item **Fornecedores** entra na barra lateral (o prompt cita o "menu Fornecedores" em 5.12). No celular ele fica em "Mais".

### Autenticação
`/login`, `/recuperar-senha`, `/redefinir-senha`, `/auth/callback` (troca de código do Supabase, convite de equipe).

### Público (sem login; tudo validado no servidor)

| Rota | O quê |
|---|---|
| `/a/[token]` (+ `/lista`, `/acompanhamento`, `/planejamento`, `/fornecedores`, `/envio`) | área do anfitrião |
| `/c/[token]` | convite individual + RSVP |
| `/e/[slug]` | site do evento + confirmação por nome |
| `/r/[chave]` | página de confirmação para o botão do site personalizado |
| `/embed/rsvp/[chave]` | iframe do widget (com `frame-ancestors` dos domínios autorizados) |
| `/f/[token]` | link do fornecedor (roteiro dele + "Estou ciente") |
| `/docs/integracao` | documentação da API pública |
| `/privacidade` | aviso de privacidade completo |

### API (route handlers)

| Rota | Uso |
|---|---|
| `POST /api/public/rsvp/search` · `verify` · `GET group` · `POST submit` | API pública (5.9), CORS só para `allowed_origins` |
| `POST /api/convite/[token]/rsvp` · `GET /api/convite/[token]/ics` | RSVP e `.ics` do convite |
| `GET /api/og/convite/[token]` · `/api/og/site/[slug]` | imagens OG 1200×630 |
| `POST /api/anfitriao/[token]/...` | ações do anfitrião (grupos, pessoas, tarefas, comentários, pedidos, escolher fornecedor) |
| `POST /api/fornecedor/[token]/ciente` | "Estou ciente" |
| `GET /api/checkin/[eventId]/snapshot` · `POST /api/checkin/sync` | check-in offline |
| `POST /api/uploads/imagem` | recebe a imagem, gera WebP e miniatura |
| `GET /api/eventos/[id]/export.(csv|pdf)` · `/roteiro.pdf` | exportações |
| `GET /api/agenda/[id].ics` | exportar evento para Google Agenda |

Ações do admin e da equipe usam **Server Actions** com o cliente Supabase do usuário (RLS vale). Só as rotas públicas usam a chave de serviço, sempre depois de resolver o token e sempre filtrando pelo `event_id`/`group_id` desse token.

---

## 4. Decisões técnicas que precisam do seu ok

1. **Tokens que precisam ser copiados de novo.** O prompt manda guardar só o hash. Mas a Jaciara precisa copiar o link do anfitrião, do convidado e do fornecedor várias vezes (reenviar, copiar link). Só com o hash, cada "copiar" teria de gerar um token novo e **quebraria o link já enviado**.
   **Proposta:** guardar o `token_hash` (SHA-256, usado na busca) **e** o token cifrado com AES-256-GCM (`token_enc`), com a chave numa variável de ambiente (`TOKEN_ENCRYPTION_KEY`). Um vazamento só do banco não expõe nenhum link. Alternativa: só hash, e o link só aparece na hora em que é gerado.
2. **Valores escondidos da equipe.** RLS filtra linhas, não colunas. Por isso os campos só da admin ficam em tabelas separadas, acessíveis só pela admin: `event_financials` (valor do evento), `supplier_private` (faixa de preço, observações internas, avaliação), `event_supplier_private` (valor combinado, observações internas) e `supplier_reviews`.
3. **Equipe na agenda.** A tabela do prompt diz que a equipe vê *todos* os eventos na agenda (nome, data, local), mas a regra de RLS diz "só os eventos em que está escalada". Para fazer as duas coisas: a tabela `events` só abre para a equipe escalada; a agenda usa a função `agenda_events()`, que devolve só nome, tipo, status, data, horário e local de todos os eventos da org.
4. **Parceiro (Felipe).** Não tem acesso direto a nenhuma tabela. Ele usa as funções `partner_events()` (nome, data, anfitriões, totais de confirmação) e `partner_set_custom_site()` (colar o endereço do site e gerar a chave). Assim, ele não vê convidados, telefones nem valores, nem por erro de tela.
5. **Token temporário da API pública (15 min)** e sessão do anfitrião: JWT assinado no servidor (HMAC, `PUBLIC_SESSION_SECRET`). Não precisa de tabela.
6. **Limite de requisições** guardado no próprio Postgres (`rsvp_lookup_attempts` e `rate_limit_hits`), sem serviço extra. Depois de 10 buscas sem sucesso em 10 minutos, o sistema pede para esperar 10 minutos. Proponho a espera em vez de captcha: um captcha de terceiros carrega script pesado e de fora.
7. **Código de 6 dígitos do anfitrião** (opcional no prompt): proponho deixar para depois do MVP. O link com token já é forte.
8. **Cor "cancelado" `#7A837D`:** sobre o papel dá 3,6:1 e não passa no AA para texto (o próprio site já trocou essa cor). Uso `#7A837D` no ícone e na borda do badge, e `#5F6963` no texto.
9. **Supabase local precisa de Docker**, e ele não está instalado nesta máquina (node 24 e npm 11 estão ok). Veja a pergunta T1 no `DECISOES.md`.
10. **Repositório:** o `.gitignore` da raiz já usa lista branca e deixa `sistema/` de fora. Na Etapa 1 faço `git init` dentro de `sistema/`, sem tocar em nada da raiz nem do `../site`.

---

## 5. Como o acesso público funciona (resumo)

```
Convidado abre /c/<token>
  → servidor: hash(token) → guest_groups.token_hash  (chave de serviço)
  → contexto { org_id, event_id, group_id }  ← tudo que vem depois filtra por isso
  → devolve só: dados do evento para o convite + integrantes DESTE grupo
  → marca viewed_at, grava activity_log (actor = convidado)
```

Esse mesmo padrão vale para o anfitrião (`host_links`), o fornecedor (`event_suppliers`) e o site externo (`embed_keys` + checagem do `Origin`). O código do servidor nunca consulta as tabelas públicas sem passar por um `resolve*Token`, e há teste automatizado para isso.

---

## 6. Ordem de trabalho

Sigo a seção 7 do prompt. Paro e mostro nas etapas marcadas: 0 (este plano), 2, 3C, 5, 6, 7, 8. Nas outras, entrego e sigo direto, salvo se você preferir parar em todas.
Antes de dizer que uma etapa está pronta: `npm run lint`, `npm run typecheck`, testes, e a tela aberta no navegador no desktop e no celular.
