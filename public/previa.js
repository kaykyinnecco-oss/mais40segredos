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
simular('.legal', 'Aviso legal e privacidade', 'Produto digital em PDF para uso pessoal, com pagamento único. O preço está sujeito a confirmação. Nenhum pedido ou pagamento é processado aqui. Os botões de escolha não enviam dados. O link de suporte abre o WhatsApp, sujeito à política de privacidade desse serviço.')
