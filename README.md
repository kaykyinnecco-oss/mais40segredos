# Mais 40 Segredos da Riqueza de Salomão

O build estático em Node.js 24 gera a pasta `dist`. O deploy na Vercel acompanha a branch `main`. Os componentes oficiais da Cakto usam a oferta `33fxi5o` e a área de membros como destino das duas decisões.

| URL a cadastrar na etapa anterior | Tipo enviado à Cakto |
| --- | --- |
| https://mais40segredos.vercel.app/?tipo=upsell | upsell |
| https://mais40segredos.vercel.app/?tipo=downsell | downsell |

As rotas anteriores `/upsell` e `/downsell` continuam funcionando quando o parâmetro está ausente. Um tipo inválido, repetido ou ausente na raiz mantém a decisão inativa. Não adicionar tokens de compra manualmente.

## Operação

- `src/oferta.mjs` define o identificador da oferta, o preço exibido em centavos e o prazo em minutos. A cobrança é definida na Cakto. Conferir o total em ambos os fluxos a cada alteração comercial.
- `public/oferta.js` define o tipo antes de carregar o script oficial. O script da Cakto obtém o token da URL, o transfere para a sessão da aba quando disponível e pode limpar os parâmetros de autenticação da barra de endereços. A validação de identidade, o processamento, a recuperação de pagamentos pendentes e a navegação são da Cakto.
- O relógio usa a primeira apresentação visível e guarda o início na sessão da aba, separado por oferta e por uma referência derivada do token. O acesso público não consome o prazo da compra. O fim do relógio bloqueia novos aceites na página. A recusa permanece disponível fora do processamento. A expiração comercial e a deduplicação entre sessões dependem da plataforma.
- A fonte e os ícones têm licenças em `public/assets`. O PDF não integra o repositório.

## Verificação

Execute `node build.mjs` e `node --test tests/prazo.test.mjs`. Com Playwright, Chrome ou WebKit disponíveis, rode `node tests/preview.cjs`. Por padrão o teste inicia um servidor local temporário. Para verificar a implantação, defina `BASE_URL=https://mais40segredos.vercel.app`. Para WebKit use `BROWSER=webkit`.

O teste carrega o script oficial, usa dados sintéticos e intercepta a API e a navegação antes da rede. Não gera Pix, não envia pedidos e não confirma pagamentos. A homologação comercial requer sessões originadas pelo funil, verificação do valor final, validação da aprovação pelo banco, acesso ao produto e destino das duas decisões.
