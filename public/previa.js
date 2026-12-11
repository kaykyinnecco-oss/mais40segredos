import { prepararPrazo, mostrarPrazo } from './prazo.js'

const dialogo = document.querySelector('dialog')

function simular(seletor, titulo, mensagem) {
  const botao = document.querySelector(seletor)
  botao.addEventListener('click', () => {
    dialogo.querySelector('h2').textContent = titulo
    dialogo.querySelector('p').textContent = mensagem
    dialogo.showModal()
  })
  botao.disabled = false
}

simular('.accept', 'Aceite simulado', 'Esta prévia não gera cobrança nem adiciona produtos à sua compra.')
simular('.decline', 'Recusa simulada', 'A simulação termina aqui. Sua compra anterior permanece inalterada.')
simular('.legal', 'Aviso legal e privacidade', 'Produto digital em PDF para uso pessoal, com pagamento único. O preço está sujeito a confirmação. O cronômetro guarda apenas o horário de início neste navegador. Nenhum pedido ou pagamento é processado aqui. Os botões de escolha não enviam dados. O link de suporte abre o WhatsApp, sujeito à política de privacidade desse serviço.')

// Só para demonstração. Não vincular este horário a pagamentos ou descontos reais.
const chave = 'mais40:demonstracao:inicio'
function janelaDeDemonstracao(inicio) {
  const duracao = Number(document.querySelector('.deadline').dataset.minutos) * 60000
  return { inicio, fim: new Date(Date.parse(inicio) + duracao).toISOString() }
}

function encerrar() {
  document.querySelector('.accept').disabled = true
  document.querySelector('#prazo').textContent = 'Simulação encerrada'
  document.querySelector('.exclusive').classList.add('ended')
}

try {
  const salvo = localStorage.getItem(chave)
  if (salvo) {
    mostrarPrazo(janelaDeDemonstracao(salvo), encerrar)
  } else {
    prepararPrazo(() => {
      const inicio = localStorage.getItem(chave) ?? new Date().toISOString()
      localStorage.setItem(chave, inicio)
      return janelaDeDemonstracao(inicio)
    }, encerrar)
  }
} catch {
  document.querySelector('.deadline').hidden = true
}
