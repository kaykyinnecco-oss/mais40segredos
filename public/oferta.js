import { prepararPrazo, mostrarPrazo } from './prazo.js'

const grupo = document.querySelector('#decisao')
const aceite = grupo.querySelector('.accept')
const recusa = grupo.querySelector('.decline')
const modo = document.querySelector('#modo')
const dialogo = document.querySelector('dialog')
const parametros = new URLSearchParams(location.search)
const tipos = parametros.getAll('tipo')
const tipo = tipos.length === 0 ? document.body.dataset.fluxo : tipos.length === 1 ? tipos[0] : null
const fluxoValido = tipo === 'upsell' || tipo === 'downsell'
const chave = 'mais40:' + aceite.getAttribute('offer-id')
const duracao = Number(document.querySelector('.deadline').dataset.minutos) * 60_000
let fim = 0

function informar(titulo, mensagem) {
  dialogo.querySelector('h2').textContent = titulo
  dialogo.querySelector('p').textContent = mensagem
  dialogo.showModal()
}

document.querySelector('.legal').addEventListener('click', () => {
  informar('Aviso legal e privacidade', 'Produto digital em PDF para uso pessoal, com pagamento único. A Cakto processa o pagamento e o acesso à área de membros. O navegador guarda o prazo da oferta e os dados de sessão necessários para continuar a compra. O link de suporte abre o WhatsApp, sujeito à política de privacidade desse serviço.')
})

// A Cakto recebe a URL original e gerencia o token, inclusive na recarga.
// A página só guarda uma referência não reversível para separar os prazos.
async function identificarSessao() {
  if (!fluxoValido) return null
  const tokens = [...parametros.getAll('upsellToken'), ...parametros.getAll('upsell_token')]
  const navegacao = performance.getEntriesByType('navigation')[0]?.type
  const registro = chave + ':atual'
  if (!tokens.length && ['reload', 'back_forward'].includes(navegacao)) {
    const anterior = JSON.parse(sessionStorage.getItem(registro) || 'null')
    if (anterior?.tipo === tipo) return anterior.id
  }
  sessionStorage.removeItem(registro)
  if (tokens.length !== 1 || !tokens[0].trim()) return null
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tokens[0]))
  const id = Array.from(new Uint8Array(resumo), n => n.toString(16).padStart(2,'0')).join('')
  sessionStorage.setItem(registro, JSON.stringify({ id, tipo }))
  return id
}

function iniciarRelogio(id) {
  // Um acesso público anterior não consome os dez minutos de uma nova compra.
  const relogio = chave + ':prazo:' + (id || 'visita')
  function janela(inicio) {
    fim = Date.parse(inicio) + duracao
    return { inicio, fim: new Date(fim).toISOString() }
  }
  function encerrar() {
    // O modal Pix e a confirmação de cartão continuam sob controle da Cakto.
    aceite.dataset.expirou = ''
    aceite.shadowRoot?.querySelector('button')?.setAttribute('aria-disabled','true')
    document.querySelector('#prazo').textContent = 'Oferta encerrada'
    document.querySelector('.exclusive').classList.add('ended')
  }
  const salvo = sessionStorage.getItem(relogio)
  if (salvo) {
    mostrarPrazo(janela(salvo), encerrar)
    return
  }
  prepararPrazo(() => {
    const inicio = new Date(Date.now()).toISOString()
    sessionStorage.setItem(relogio, inicio)
    return janela(inicio)
  }, encerrar)
}

function carregarCakto() {
  aceite.setAttribute('offer-type', tipo)
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://caktoscripts.nyc3.cdn.digitaloceanspaces.com/upsell.js'
    script.onload = resolve
    script.onerror = reject
    document.head.append(script)
  })
}

async function iniciar() {
  const id = await identificarSessao()
  iniciarRelogio(id)
  if (!fluxoValido) {
    modo.textContent = 'Sem sessão de compra'
    return
  }

  await carregarCakto()
  const sim = aceite.shadowRoot?.querySelector('button')
  const nao = recusa.shadowRoot?.querySelector('button')
  if (!sim || !nao) throw Error('Componentes indisponíveis')
  if (!id) modo.textContent = 'Sem sessão de compra'
  if (aceite.hasAttribute('data-expirou')) sim.setAttribute('aria-disabled', 'true')

  // Somente os dois botões iniciais. Nunca interceptar eventos do modal
  // de pagamento, nem efetuar pedidos ou redirecionamentos pela página.
  let recusando = false
  grupo.addEventListener('click', evento => {
    const caminho = evento.composedPath()
    const aceitar = caminho.includes(sim)
    if (!aceitar && !caminho.includes(nao)) return
    if (!id || recusando || sim.disabled || (aceitar && (!fim || Date.now() >= fim))) {
      evento.preventDefault()
      evento.stopImmediatePropagation()
      return
    }
    if (!aceitar) recusando = true
  }, true)
  grupo.inert = !id
}

iniciar().catch(() => {
  modo.textContent = 'Não foi possível carregar a oferta. Recarregue a página.'
})
