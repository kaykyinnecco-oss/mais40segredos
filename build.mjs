import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { oferta, rotas } from './src/oferta.mjs'

function reais(centavos) {
  if (!Number.isSafeInteger(centavos) || centavos <= 0) throw Error('Valor inválido')
  return 'R$ ' + (centavos / 100).toFixed(2).replace('.', ',')
}

const { precoCentavos, referenciaCentavos, whatsapp } = oferta
if (referenciaCentavos !== null && referenciaCentavos <= precoCentavos) {
  throw Error('Verifique a referência comercial')
}
const mensagem = 'Olá! Tenho uma dúvida sobre a oferta de Mais 40 Segredos da Riqueza de Salomão.'
const modelo = readFileSync('src/oferta.html', 'utf8')
  .replace('{{versao}}', createHash('sha256').update(readFileSync('public/oferta.js'))
    .update(readFileSync('src/prazo.mjs')).digest('hex').slice(0, 12))
  .replace(/{{icone:([a-z-]+)}}/g, (_, nome) =>
    readFileSync('src/icons/' + nome + '.svg', 'utf8')
      .replace('<svg', '<svg aria-hidden="true" focusable="false"')
      .replace(/\s+/g, ' '))
  .replace('{{preco}}', reais(precoCentavos))
  .replace('{{ofertaCakto}}', oferta.ofertaCakto)
  .replace('{{referencia}}', referenciaCentavos === null ? '' : '<del>De ' + reais(referenciaCentavos) + '</del>')
  .replace('{{suporte}}', 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(mensagem))
  .replace('{{duracao}}', String(oferta.duracaoMinutos))

mkdirSync('dist', { recursive: true })
cpSync('public', 'dist', { recursive: true })
cpSync('src/prazo.mjs', 'dist/prazo.js')
for (const rota of rotas) {
  const pagina = modelo.replace('{{rota}}', rota)
  if (pagina.includes('{{')) throw Error('Campo pendente na página')
  writeFileSync('dist/' + rota + '.html', pagina)
}
