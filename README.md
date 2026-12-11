# Mais 40 Segredos da Riqueza de Salomão

Prévia pública sem transações. O projeto gera HTML estático com Node.js 24, sem dependências de produção. A Vercel serve somente `dist/` com URLs limpas. A raiz é uma demonstração neutra.

| Rota | Decisão anterior no Plano Salomão | Integração reservada |
| --- | --- | --- |
| /upsell | Aceitou | fluxos.upsell |
| /downsell | Recusou | fluxos.downsell |

## Desenvolvimento

- Execute `node build.mjs` e sirva `dist` localmente com `python -m http.server 4878 --bind 127.0.0.1 --directory dist`. Localmente use os caminhos com extensão HTML.
- Execute `node --test tests/prazo.test.mjs`. Para testar a interface, disponibilize Playwright 1.62.1 e Chrome ou WebKit e execute `node tests/preview.cjs`. As variáveis opcionais são `BASE_URL` para o domínio público sem barra final e `BROWSER=webkit` para o segundo motor.
- A fonte Plus Jakarta Sans e os ícones Lucide têm licenças em `public/assets`. O mockup WebP usa a capa e os mapas 81, 89, 96 e 120. O PDF e as páginas avulsas não fazem parte do site.
- A condição comercial fica em `src/oferta.mjs`. Valores são em centavos. Exiba uma referência apenas se houver um preço anterior documentado.

## Ativação comercial pendente

1. Confirmar com a Cakto o preço, os códigos oficiais destinados a cada fluxo e o destino de cada decisão. Confirmar a garantia antes de anunciá-la. Atualizar o aviso legal e de privacidade conforme a operação.
2. Substituir o bloco de simulação de cada rota pelos componentes oficiais validados durante o build. A compilação atual rejeita qualquer integração preenchida. Revisar as permissões do CSP conforme os domínios oficiais. A raiz deve continuar sem cobrança.
3. Preservar a URL original e seus parâmetros de sessão. A prévia não interpreta a query string, não usa armazenamento local e não encaminha parâmetros ao WhatsApp. Nunca incluir chaves privadas no HTML.
4. O componente de prazo de `src/prazo.mjs` está fora do pacote público. Só o incluir quando a Cakto bloquear cobranças vencidas. Chamar `prepararPrazo(consultarJanela, aoExpirar)` após validar a sessão. A consulta assíncrona ocorre quando o card aparece em uma aba visível. O servidor deve registrar a primeira apresentação, devolver os mesmos horários ISO `{inicio, fim}` por compra mesmo após recarga e respeitar `duracaoMinutos`. A função de expiração deve desativar o aceite e preservar a recusa e os acessos anteriores. Não liberar cobrança sem validação comercial no servidor.
5. Em ambiente de teste, verificar nos dois caminhos os destinos de aceite e recusa, falhas, atualização, duplo toque, sessão expirada e rastreamento. Só então substituir a prévia e apontar os caminhos do Plano Salomão para as rotas homologadas.
