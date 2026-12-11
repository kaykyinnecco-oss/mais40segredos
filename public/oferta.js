const aceite = document.querySelector('cakto-upsell-accept')
const modo = document.querySelector('#modo')
const parametros = new URLSearchParams(location.search)
const tipos = parametros.getAll('tipo')
const tipo = tipos.length === 0 ? document.body.dataset.fluxo : tipos.length === 1 ? tipos[0] : null
const scriptOficial = 'https://caktoscripts.nyc3.cdn.digitaloceanspaces.com/upsell.js'

// A Cakto recebe a URL original e é a única responsável pela sessão,
// pelo processamento e pela navegação após o aceite ou a recusa.
if (tipo === 'upsell' || tipo === 'downsell') {
  aceite.setAttribute('offer-type', tipo)
  const script = document.createElement('script')
  script.src = scriptOficial
  script.onerror = () => { modo.textContent = 'Não foi possível carregar a oferta. Recarregue a página.' }
  document.head.append(script)
} else {
  modo.textContent = 'Sem sessão de compra'
}

// Independente do carregamento da Cakto. Uma falha no armazenamento ou
// no relógio não pode impedir a inicialização dos componentes oficiais.
const relogio = new URL('./prazo.js', import.meta.url)
relogio.search = new URL(import.meta.url).search
import(relogio.href).then(({ iniciarRelogio }) => iniciarRelogio(aceite, parametros))
  .catch(() => { document.querySelector('.deadline').hidden = true })

document.querySelector('.legal').addEventListener('click', () => {
  const dialogo = document.querySelector('dialog')
  dialogo.querySelector('h2').textContent = 'Aviso legal e privacidade'
  dialogo.querySelector('p').textContent = 'Produto digital em PDF para uso pessoal, com pagamento único. A Cakto processa o pagamento e o acesso à área de membros. O navegador guarda o prazo da oferta e os dados de sessão necessários para continuar a compra. O link de suporte abre o WhatsApp, sujeito à política de privacidade desse serviço.'
  dialogo.showModal()
})
