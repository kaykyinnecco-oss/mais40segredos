// A referência serve exclusivamente para não misturar o prazo de uma
// visita avulsa com o de uma compra. Nunca autoriza ou valida pagamentos.
async function chaveDoPrazo(aceite, parametros) {
  const prefixo = 'mais40:' + aceite.getAttribute('offer-id')
  const registro = prefixo + ':relogio'
  const token = parametros.get('upsellToken') || parametros.get('upsell_token')
  let referencia = 'visita'
  if (token) {
    const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
    referencia = Array.from(new Uint8Array(resumo), n => n.toString(16).padStart(2, '0')).join('')
  } else if (['reload', 'back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type)) {
    referencia = sessionStorage.getItem(registro) || referencia
  }
  sessionStorage.setItem(registro, referencia)
  return prefixo + ':prazo:' + referencia
}

function encerrar(aceite) {
  document.querySelector('#prazo').textContent = 'Oferta encerrada'
  document.querySelector('.exclusive').classList.add('ended')
  aceite.dataset.expirou = ''
  // Desativa só o botão de novas compras. Não desmontar o componente,
  // o modal Pix, o desafio do cartão ou o botão de recusa.
  customElements.whenDefined('cakto-upsell-accept').then(() => {
    const botao = aceite.shadowRoot?.querySelector('button[part="button"]')
    if (!botao) return
    const bloquear = () => { if (!botao.disabled) botao.disabled = true }
    bloquear()
    new MutationObserver(bloquear).observe(botao, { attributeFilter: ['disabled'] })
  })
}

export async function iniciarRelogio(aceite, parametros) {
  const chave = await chaveDoPrazo(aceite, parametros)
  const duracao = Number(document.querySelector('.deadline').dataset.minutos) * 60000
  const expirar = () => encerrar(aceite)
  const janela = inicio => ({ inicio, fim: new Date(Date.parse(inicio) + duracao).toISOString() })
  const salvo = sessionStorage.getItem(chave)
  if (salvo) return mostrarPrazo(janela(salvo), expirar)
  prepararPrazo(() => {
    const inicio = new Date(Date.now()).toISOString()
    sessionStorage.setItem(chave, inicio)
    return janela(inicio)
  }, expirar)
}

export function prepararPrazo(consultarJanela, aoExpirar) {
  if (typeof consultarJanela !== 'function' || typeof aoExpirar !== 'function') return
  const card = document.querySelector('.exclusive')
  let visivel = false
  let solicitado = false
  const observer = new IntersectionObserver(([entrada]) => {
    visivel = entrada.intersectionRatio >= .5
    apresentar()
  }, { threshold: .5 })

  async function apresentar() {
    if (solicitado || !visivel || document.visibilityState !== 'visible') return
    solicitado = true
    observer.disconnect()
    document.removeEventListener('visibilitychange', apresentar)
    try {
      const janela = await consultarJanela()
      if (janela) mostrarPrazo(janela, aoExpirar)
      else document.querySelector('.deadline').hidden = true
    } catch {
      // Não iniciar uma nova contagem se a consulta falhar.
      document.querySelector('.deadline').hidden = true
    }
  }
  document.addEventListener('visibilitychange', apresentar)
  observer.observe(card)
}

export function mostrarPrazo(janela, aoExpirar) {
  if (!janela) return
  const aviso = document.querySelector('.deadline')
  const tempo = aviso.querySelector('time')
  const inicio = Date.parse(janela.inicio)
  const fim = Date.parse(janela.fim)
  const duracao = Number(aviso.dataset.minutos) * 60000
  if (!(duracao > 0) || duracao >= 100 * 60000 || fim - inicio !== duracao || Date.now() < inicio) {
    aviso.hidden = true
    return
  }
  aviso.classList.remove('pending')
  aviso.hidden = false
  let timer

  function atualizar() {
    clearTimeout(timer)
    const restante = fim - Date.now()
    const segundos = Math.ceil(restante / 1000)
    if (segundos <= 0) {
      document.removeEventListener('visibilitychange', atualizar)
      tempo.textContent = '00:00'
      tempo.dateTime = 'PT0S'
      aoExpirar()
      return
    }
    tempo.textContent = [Math.floor(segundos / 60), segundos % 60]
      .map(n => String(n).padStart(2, '0')).join(':')
    tempo.dateTime = 'PT' + segundos + 'S'
    timer = setTimeout(atualizar, restante % 1000 || 1000)
  }
  document.addEventListener('visibilitychange', atualizar)
  atualizar()
}
