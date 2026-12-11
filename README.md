# Mais 40 Segredos da Riqueza de Salomão

A aplicação estática usa Node.js 24 no build e os componentes oficiais da Cakto no navegador. A Vercel publica a pasta `dist` da branch `main`.

| Entrada no funil | URL de produção |
| --- | --- |
| Upsell | https://mais40segredos.vercel.app/?tipo=upsell |
| Downsell | https://mais40segredos.vercel.app/?tipo=downsell |

O parâmetro `tipo` seleciona o tipo da oferta `33fxi5o`. Sem esse parâmetro, os caminhos anteriores `/upsell` e `/downsell` continuam disponíveis. A raiz sem tipo, um valor desconhecido ou parâmetros repetidos não inicializam o checkout.

## Integração

O HTML recebe o identificador a partir de `src/oferta.mjs`. O arquivo `public/oferta.js` define o tipo antes de carregar o script da Cakto. A plataforma gerencia os dados da compra, o processamento e as duas decisões com destino `members_area`. O aplicativo não cria tokens nem envia pagamentos diretamente. Em acesso anônimo, a recusa pode abrir o login. O aceite exige uma sessão de compra para a operação pós-compra. A abertura dos links manualmente não valida o funil.

O cronômetro fica isolado da inicialização do checkout. Guarda na aba o horário de início e uma referência derivada do token para separar os prazos. Ao vencer, bloqueia apenas novos aceites na página. A expiração comercial e a deduplicação entre sessões dependem da Cakto.

Para encaminhar compradores, a etapa anterior do funil precisa apontar para as URLs acima e preservar os dados originais da Cakto. Não usar links de prévias antigas.

## Testes

Execute `node build.mjs` e `node --test tests/prazo.test.mjs`. Com Playwright, Chrome e WebKit disponíveis, rode `node tests/cakto.cjs` e repita com `BROWSER=webkit`. Para verificar a hospedagem use `BASE_URL=https://mais40segredos.vercel.app`.

O teste de navegador usa uma sessão anônima isolada, o script remoto oficial e apenas requisições GET. Confere a interface, a configuração, a persistência do relógio e a navegação real da recusa. Não aciona o aceite, não cria dados de compra e não simula respostas financeiras. A confirmação do valor cobrado, do pagamento, da liberação de acesso e da navegação autenticada exige uma compra autorizada.
