# JK Gestão — instruções do projeto

Este projeto é o **sistema de gestão de eventos da JK Cerimonial & Assessoria**.

## Fonte da verdade
- **`PROMPT_SISTEMA_JK.md`** (nesta pasta) define tudo: escopo, design, modelo de dados, fluxos, etapas e checklist. Leia-o inteiro antes de qualquer código e siga as etapas na ordem (seção 7).
- Ao final de cada etapa: **pare, mostre funcionando e espere o "ok" do Felipe**.
- As respostas da Jaciara às perguntas da seção 11 ficam em `DECISOES.md`. Crie o arquivo na Etapa 0 e mantenha-o atualizado.

## Limites
- Todo o código do sistema fica **dentro desta pasta (`sistema/`)**.
- A pasta irmã `../site` é o site institucional, outro projeto. **Não altere nada lá.** Só copie os arquivos de marca indicados na seção 3 do prompt para `public/brand/`.
- Repositório Git próprio para esta pasta, separado do site.

## Convenções
- Next.js (App Router) + TypeScript + Tailwind + Supabase. Interface em português do Brasil, fuso `America/Fortaleza`, datas `dd/mm/aaaa`, telefones em `+55DDDNÚMERO`.
- Migrações SQL em `supabase/migrations`, uma por mudança, com RLS em todas as tabelas de negócio (`org_id`).
- Segredos só em variáveis de ambiente (`.env.local`, nunca commitado). Crie `.env.example` com os nomes das variáveis.
- Tokens públicos (anfitrião, convite, fornecedor, site externo): 32 bytes aleatórios; guardar só o hash.
- Antes de dizer que uma etapa está pronta: rodar `npm run lint`, `npm run typecheck`, os testes e abrir a tela no navegador (desktop e celular).
