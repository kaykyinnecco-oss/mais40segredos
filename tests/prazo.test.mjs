import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mostrarPrazo, prepararPrazo } from '../src/prazo.mjs'

test('a janela validada não reinicia em novo acesso e o aceite expira', t => {
  const inicio = '2026-12-10T10:00:00Z'
  const fim = '2026-12-10T10:10:00Z'
  const tempo = {}
  const aviso = {hidden:true, dataset:{minutos:10}, querySelector:() => tempo}
  const elementos = {'.deadline':aviso, '.cost':{}, '.expired':{hidden:true}}
  globalThis.document = Object.assign(new EventTarget(), {querySelector: seletor => elementos[seletor]})
  t.after(() => { delete globalThis.document })
  const expirar = t.mock.fn()
  t.mock.timers.enable({apis:['Date','setTimeout'], now:Date.parse(inicio)})
  mostrarPrazo(null, expirar)
  mostrarPrazo({inicio, fim:inicio}, expirar)
  assert.equal(aviso.hidden,true)
  mostrarPrazo({inicio,fim}, expirar)
  assert.equal(tempo.textContent,'10:00')
  t.mock.timers.tick(90_000)
  assert.equal(tempo.textContent,'08:30')
  t.mock.timers.reset()
  t.mock.timers.enable({apis:['Date','setTimeout'], now:Date.parse(inicio)+90_000})
  mostrarPrazo({inicio,fim}, expirar)
  assert.equal(tempo.textContent,'08:30')
  t.mock.timers.tick(510_000)
  assert.equal(aviso.hidden,true)
  assert.equal(elementos['.cost'].hidden,true)
  assert.equal(elementos['.expired'].hidden,false)
  assert.equal(expirar.mock.callCount(),1)
})

test('consulta somente na primeira apresentação visível do card', t => {
  const consulta = t.mock.fn(async () => null)
  let intersecao
  globalThis.document = Object.assign(new EventTarget(), {
    visibilityState: 'hidden',
    querySelector: () => ({})
  })
  globalThis.IntersectionObserver = class {
    constructor(callback) { intersecao = callback }
    observe() {}
    disconnect() {}
  }
  t.after(() => {
    delete globalThis.document
    delete globalThis.IntersectionObserver
  })
  prepararPrazo(consulta, () => {})
  intersecao([{intersectionRatio:1}])
  assert.equal(consulta.mock.callCount(), 0)
  intersecao([{intersectionRatio:0}])
  document.visibilityState = 'visible'
  document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(consulta.mock.callCount(), 0)
  intersecao([{intersectionRatio:1}])
  document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(consulta.mock.callCount(), 1)
})
