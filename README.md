# Femik — site institucional

Site da **Femik**, estúdio digital para empresas em crescimento:
presença (sites e sistemas web), automação de processos, análise de dados e mídias digitais —
tudo integrado num único método.

- **Link público (GitHub Pages):**
  - English (padrão): https://femik.ca/
  - Português: https://femik.ca/pt/
  - Español: https://femik.ca/es/
- **Estado:** protótipo (v0.1) — publicado no GitHub Pages, em validação. Domínio próprio femik.ca (GitHub Pages); e-mail Zoho Mail Lite (kim@femik.ca)

## Seções
1. Loading rápido com o logo em 3D (Three.js; se o WebGL falhar, mostra o logo em SVG)
2. Hero com carrossel de serviços (autoplay, setas, pontos e gesto de arrastar no celular). "Ver serviços" expande o quadro para a esquerda (no celular, abre no lugar) com mais detalhes de cada serviço; ✕ ou Esc fecha
3. Quem somos, com infográfico do Método Femik (Diagnóstico → Presença → Automação → Dados)
4. O time: polaroides em ordem aleatória a cada carregamento. No desktop, passar o mouse destaca uma foto (+5%) e deixa as outras cinzas e desfocadas; no celular, pilha de polaroides para deslizar de lado
5. Depoimentos (**exemplos** — trocar por relatos reais antes da versão final)
6. Conecte-se conosco: convite ao Raio-X digital (briefing em /form) + WhatsApp e e-mail + botão flutuante

## Idiomas
O site existe em **português, inglês e espanhol**, cada um numa página estática própria
(`/` em inglês, `/pt/`, `/es/`). Assim o Google indexa cada idioma e a prévia do link no WhatsApp
aparece no idioma do link compartilhado.

- **Inglês por regra:** o endereço principal é a versão em inglês. Se algo falhar
  (JavaScript bloqueado, navegador dentro de um app), o visitante vê inglês.
- **Idioma automático:** se o celular/navegador estiver em português ou espanhol, a página
  principal abre direto `/pt/` ou `/es/`, antes de aparecer. Qualquer outro idioma
  (hindi, chinês, alemão…) fica no inglês. Não redireciona robôs (Google, prévias de link),
  quem já escolheu um idioma, nem links com `?lang=en|pt|es`, que também fixam a escolha.
- Links diretos `/pt/` e `/es/` são sempre respeitados. Links antigos `/en/` levam à raiz.
- Seletor no cabeçalho com globo + nome do idioma ("English", "Español", "Português"),
  visível também no celular. Sem bandeiras: bandeira indica país, não idioma.
- Formulário e mensagens do WhatsApp saem no idioma da página.
- Para idiomas que não temos, o navegador do visitante oferece tradução automática.

**Como editar textos:** não edite `index.html`, `pt/index.html` nem `es/index.html` à mão,
porque eles são gerados.
1. Textos: `i18n/pt.json`, `i18n/en.json`, `i18n/es.json`
2. Estrutura da página: `src/index.template.html`
3. Gere as páginas: `python tools/build.py` (Python 3, sem instalar nada)

**QR codes** (`marca/qr/`): `femik-qr-automatico` abre no idioma do celular de quem escaneia;
os outros fixam português, inglês ou espanhol. Para gerar de novo (ex.: após mudar o domínio):
`python tools/make_qr.py` (requer OpenCV). O script confere a leitura de cada QR.

**Novo idioma:** copie `i18n/en.json` para `i18n/<código>.json`, traduza e acrescente o
código em `LANGS` no topo de `tools/build.py`.

## Briefing do cliente (femik.ca/form)
Formulário interativo que substitui a reunião de diagnóstico (R3). Não aparece no Google (`noindex` + `robots.txt`).

- **Duas entradas:**
  - **Lead convidado:** digita um código `FMK-XXXX-XX` (a "chave"), enviado no contato R2. **O código é gerado pelo CRM**
    (cada lead nasce com o seu, único; o convite em PT/EN/ES e para WhatsApp sai do cadastro do lead). O código identifica o lead na resposta.
  - **Visitante do site:** o card "Raio-X digital" abre `form/?origem=site`, **sem código**. O progresso fica num
    identificador do aparelho (`SITE-…`). Anti-spam leve: não envia se a resposta levou menos de 45 s ou se o mesmo
    aparelho já enviou há menos de 10 min. O e-mail chega com "[Site]" no assunto (leads: "[Lead FMK-…]") e o campo "Origem".
- **Envio (dois canais, troca automática):** 1º **Web3Forms** → contato@femik.ca (grupo que entrega a Kim, Isabel e Felipe;
  grátis até 250/mês; chave em `CONFIG.web3formsKey`). Se falhar, 2º **FormSubmit** → kim@ com cópia para isabel@ e felipe@.
  Se os dois falharem, as respostas ficam salvas no aparelho e o cliente pode tentar de novo ou enviar por e-mail.
  O relatório vem sempre em português, com uma **avaliação automática**: temperatura do lead, serviços sugeridos,
  maturidade digital, clareza de marca, urgência, capacidade de investimento, insatisfação e pontos de atenção,
  e os dados brutos em JSON para o CRM (importados na aba **Raio-X** do lead).
- **Avaliação automática (`form/evaluate.js`):** resposta que falta não vira nota — cada nota só existe com respostas
  que a sustentam ("sem dado" no lugar de um valor neutro). A temperatura usa só os sinais respondidos (prazo 40%,
  investimento 30%, satisfação 30%); com menos de 2 dos 3, o lead fica **⚪ Inconclusivo**. O e-mail também traz a
  **completude** (quanto das perguntas que pesam foi respondido) e a confiança. **O CRM usa uma cópia deste arquivo**
  (`crm-femik/js/vendor/raiox-evaluate-site.js`): ao mudar a avaliação ou as perguntas, copie `evaluate.js` e
  `questions.js` para o CRM.
- **Envio direto para o CRM:** o formulário manda as respostas primeiro para a Edge Function `raio-x` do Supabase
  (`CONFIG.crmIntake`). Se o CRM confirmar que gravou, o e-mail sai **curto** (aviso com link do lead no CRM); se o CRM
  falhar ou demorar mais de 12 s, sai o **e-mail completo** de sempre, como cópia de segurança. Detalhes: README do crm-femik.
- **Idiomas:** PT, EN e ES (inglês por padrão, ou o idioma do celular).
- **Editar perguntas:** `form/questions.js` (não mude os ids das opções). Pesos da avaliação: `form/evaluate.js`.
- **Limite conhecido:** a checagem do código no formulário é feita no navegador — impede acesso casual, mas não é uma
  senha forte. A garantia de unicidade e a ligação ao lead ficam no CRM (tabela `lead_codes`).

## Como abrir
Site estático, sem build. Para testar localmente:

```bash
python -m http.server 8080
# abra http://localhost:8080
```

(Abrir o `index.html` direto com duplo clique também funciona, exceto o logo 3D,
que precisa de servidor por usar módulos JavaScript.)

## Onde mudar o quê
| O quê | Arquivo |
|---|---|
| Número do WhatsApp | `js/main.js` → `CONFIG` (no topo) |
| Mensagens do WhatsApp | `i18n/*.json` → `js` |
| E-mail de contato | `src/index.template.html` → seção `#contact` |
| Textos e serviços | `i18n/*.json` (depois `python tools/build.py`) |
| Cores e estilos | `css/style.css` → variáveis em `:root` |
| Logo 3D do loading | `js/logo3d.js` |
| Fotos do time | `assets/team/*.jpg` (640×800); textos em `i18n/*.json` → `team` |

## Estrutura
```
index.html        página em inglês, padrão (gerada)
pt/ · es/         páginas em português e espanhol (geradas)
en/               só redireciona links antigos para a raiz
src/              modelo da página
i18n/             textos de cada idioma
tools/build.py    gera as páginas, o idioma automático e o sitemap.xml
tools/make_qr.py  gera e confere os QR codes
css/style.css
js/main.js        interações (loader, carrossel, menu, WhatsApp)
js/logo3d.js      logo 3D (Three.js via CDN jsDelivr)
assets/logo/      logos usados pelo site + imagem de compartilhamento
form/             briefing do cliente (femik.ca/form): perguntas, avaliação (evaluate.js), código (code.js)
marca/            kit de marca (e marca/qr/ com os QR codes): SVG (texto em contorno) e PNG em alta (4096/8192 px)
```

## Identidade
- Paleta: fundo `#07060F` / `#0D0B1E`, roxo `#7C3AED` `#A855F7`, índigo `#6366F1`, azul `#2563EB`, ciano `#22D3EE`
- Tipografia do site: Sora (títulos) e Manrope (texto). Logotipo: Inter Display Bold convertida em contorno.

## SEO

- Título e descrição de cada idioma: `i18n/*.json` → `meta.title` e `meta.description`.
- Dados estruturados (JSON-LD, invisíveis): gerados pelo `tools/build.py` (empresa, serviços, países, e-mail e Instagrams em `SOCIAL`).
- Sitemap com `lastmod` e `x-default`, gerado pelo build.

## Estatísticas de visitas

Cloudflare Web Analytics (grátis, sem cookies): o script fica no fim de `src/index.template.html` (vale para EN/PT/ES) e de `form/index.html`. Painel: dash.cloudflare.com → Analytics → Web analytics → femik.ca.

## Objetivos futuros

- **Páginas por serviço (SEO de serviço):** uma página para cada serviço — Websites, Automação, Dados,
  CRM sob medida e Apps — nas 3 línguas (EN/PT/ES), cada uma com um caso real. Começar quando o primeiro
  cliente fechar e houver um projeto para mostrar. (Registrado em 07/12/2026.)
- Pedir avaliações no Perfil da Empresa no Google aos primeiros clientes.
- Acompanhar o Performance do Search Console e as visitas na Cloudflare.
