const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const { mkdirSync, readFileSync } = require('node:fs')
const { createServer } = require('node:http')
const { extname } = require('node:path')
let base = process.env.BASE_URL || ''
const remoto = base.startsWith('https://')
const tamanhos = [[360,640],[375,667],[390,844],[393,852],[412,915],[430,932],[768,1024],[1366,768],[1440,900]]

async function testarPrazo(page) {
  const inicio = Date.parse(await page.evaluate(() => localStorage.getItem('mais40:demonstracao:inicio')))
  await page.clock.setFixedTime(inicio + 1000)
  await page.reload()
  await page.waitForSelector('.deadline time')
  assert.equal(await page.innerText('time'),'09:59')
  const larguras = await page.locator('time').evaluate(el => {
    const range = document.createRange()
    const original = el.textContent
    const widths = ['11:11','00:00','09:59'].map(s => {
      el.textContent = s
      range.selectNodeContents(el)
      return range.getBoundingClientRect().width
    })
    el.textContent = original
    return widths
  })
  console.log('Larguras do contador', larguras)
  for (const [width,height] of tamanhos) {
    await page.setViewportSize({width,height})
    const medidas = await page.evaluate(() => {
      const time = document.querySelector('time')
      const digitos = time.getBoundingClientRect()
      const texto = document.querySelector('#prazo').getBoundingClientRect()
      const faixa = time.closest('.exclusive').getBoundingClientRect()
      return [document.documentElement.scrollWidth, document.documentElement.scrollHeight,
        parseFloat(getComputedStyle(time).fontSize), faixa.bottom - digitos.bottom,
        faixa.height, Math.abs(texto.top + texto.height/2 - digitos.top - digitos.height/2)]
    })
    assert.ok(medidas[0]<=width && medidas[1]<=height*2 && medidas[2]>=18 && medidas[3]>0)
    assert.ok(medidas[4]<=56 && medidas[5]<1, 'Faixa compacta e contador na mesma linha')
    await page.screenshot({path:'test-results/prazo-'+width+'.png',fullPage:true})
  }
  await page.clock.setFixedTime(inicio + 90000)
  await page.goto(base + (remoto ? '/downsell' : '/downsell.html'))
  assert.equal(await page.innerText('time'),'08:30')
  await page.clock.setFixedTime(inicio + 600000)
  await page.waitForSelector('.ended',{timeout:3000})
  assert.equal(await page.innerText('#prazo'),'Oferta encerrada')
  assert.equal(await page.innerText('time'),'00:00')
  await page.reload()
  assert.equal(await page.innerText('time'),'00:00')
  assert.equal(await page.locator('.accept').isEnabled(),false)
  await page.tap('.decline')
  assert.equal(await page.innerText('dialog h2'),'Recusa simulada')
  assert.ok(Math.max(...larguras)-Math.min(...larguras) < 1)
}

async function testar() {
  mkdirSync('test-results', { recursive: true })
  const safari = process.env.BROWSER === 'webkit'
  const browser = safari ? await webkit.launch() : await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({hasTouch:true, reducedMotion:'reduce', locale:'pt-BR'})
    const falhas = []
    page.on('pageerror', err => falhas.push(err.message))
    page.on('response', r => { if (r.status() >= 400) falhas.push(r.url()) })
    page.on('request', r => {
      if (new URL(r.url()).origin !== base || r.method() !== 'GET') falhas.push(r.url())
    })
    for (const rota of ['upsell','downsell','index']) {
      const path = rota === 'index' ? '/' : '/' + rota + (remoto ? '' : '.html')
      const url = base + path + '?utm_source=teste&abc=1&abc=2&x=%2B%3D#fim'
      const response = await page.goto(url)
      assert.equal(response.status(), 200)
      if (remoto) assert.match(response.headers()['x-robots-tag'], /noindex/)
      assert.equal(await page.getAttribute('body', 'data-fluxo'), rota)
      assert.match(await page.getAttribute('meta[name=robots]', 'content'), /noindex/)
      await page.waitForSelector('.deadline time',{timeout:3000})
      assert.match(await page.innerText('time'),/^\d\d:\d\d$/)
      assert.equal(await page.locator('.price strong').innerText(), 'R$ 8,99')
      assert.equal(await page.locator('.exclusive p').innerText(),'OFERTA EXCLUSIVA PARA COMPRADORES')
      assert.equal(await page.innerText('#prazo'),'Oferta termina em:')
      assert.doesNotMatch(await page.innerText('body'),/simulação|condição exclusiva para compradores/i)
      assert.equal(await page.locator('.preview, .terms').count(),0)
      assert.equal(await page.locator('.exclusive').evaluate(el => getComputedStyle(el).animationName),'none')
      assert.equal(await page.locator('.scene img').evaluate(el => el.naturalWidth > 0 && getComputedStyle(el).animationName === 'none'),true)
      assert.match(await page.getAttribute('footer a', 'href'), /^https:\/\/wa.me\/5522992652097\?text=/)
      await page.evaluate(() => document.fonts.ready)
      for (const [width,height] of tamanhos) {
        await page.setViewportSize({width,height})
        await page.evaluate(() => window.scrollTo(0,0))
        const metricas = await page.evaluate(() => {
          const doc = document.documentElement
          const rect = sel => document.querySelector(sel).getBoundingClientRect()
          return [doc.scrollWidth - doc.clientWidth, Math.ceil(rect('.accept').bottom), doc.scrollHeight, rect('.decline').height]
        })
        console.log(rota,width,...metricas)
        if (rota === 'upsell') await page.screenshot({path:'test-results/'+width+'.png', fullPage:true})
        if (!process.env.INSPECT) {
          assert.equal(metricas[0],0)
          assert.ok(metricas[1] <= height)
          assert.ok(metricas[2] <= height*2)
          assert.ok(metricas[3] >= 44)
        }
      }
      await page.setViewportSize({width:360,height:640})
      for (const [btn,title] of [['accept','Aceite simulado'],['decline','Recusa simulada'],['legal','Aviso legal e privacidade']]) {
        await page.tap('.'+btn)
        await page.waitForSelector('dialog[open]')
        assert.equal(await page.innerText('dialog h2'),title)
        await page.tap('dialog button')
        assert.equal(page.url(),url)
      }
      await page.reload()
      assert.equal(page.url(),url)
      await page.waitForSelector('.deadline time',{timeout:3000})
    }
    await testarPrazo(page)
    assert.deepEqual(falhas,[])
  } finally { await browser.close() }
}
async function executar() {
  if (base) return testar()
  const tipos = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2'}
  const server = createServer((req,res) => {
    const path = new URL(req.url, base).pathname
    const file = path === '/' ? '/index.html' : path
    if (!/^\/[a-z0-9./-]+$/i.test(file) || file.includes('..') || !tipos[extname(file)]) return res.writeHead(404).end()
    try {
      const data = readFileSync('dist' + file)
      res.writeHead(200, {'Content-Type': tipos[extname(file)]}).end(data)
    } catch { res.writeHead(404).end() }
  })
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  base = 'http://127.0.0.1:' + server.address().port
  try { await testar() } finally { server.close() }
}
executar().catch(error => { console.error(error); process.exitCode=1 })
