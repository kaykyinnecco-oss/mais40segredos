// A origem da janela depende do fluxo. Em produção comercial, o servidor
// deve criar um prazo único por compra e rejeitar pagamentos vencidos.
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
