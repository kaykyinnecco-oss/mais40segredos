// O servidor abre uma única janela por compra, devolve a mesma janela nas
// visitas seguintes e rejeita pagamentos fora do prazo. Nenhum início local.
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
      mostrarPrazo(janela, aoExpirar)
    } catch {
      // A consulta falhou. Não criar uma oferta com prazo local.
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
  if (!(duracao > 0) || duracao >= 100 * 60000 || fim - inicio !== duracao || Date.now() < inicio) return
  let timer

  function atualizar() {
    clearTimeout(timer)
    const restante = fim - Date.now()
    const segundos = Math.ceil(restante / 1000)
    if (segundos <= 0) {
      document.removeEventListener('visibilitychange', atualizar)
      aviso.hidden = true
      document.querySelector('.cost').hidden = true
      document.querySelector('.expired').hidden = false
      aoExpirar()
      return
    }
    tempo.textContent = [Math.floor(segundos / 60), segundos % 60]
      .map(n => String(n).padStart(2, '0')).join(':')
    tempo.dateTime = 'PT' + segundos + 'S'
    aviso.hidden = false
    timer = setTimeout(atualizar, restante % 1000 || 1000)
  }
  document.addEventListener('visibilitychange', atualizar)
  atualizar()
}
