const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const { mkdirSync, readFileSync } = require('node:fs')
const { createServer } = require('node:http')
const { extname } = require('node:path')
let base = process.env.BASE_URL || ''
const remoto = base.startsWith('https://')
const tamanhos = [[360,640],[375,667],[390,844],[393,852],[412,915],[430,932],[768,1024],[1366,768],[1440,900]]

const sdk = 'https://caktoscripts.nyc3.cdn.digitaloceanspaces.com/upsell.js'
const api = 'https://api.cakto.com.br'
const token = 'teste-local-sem-valor'
const inicio = Date.parse('2026-12-11T15:00:00Z')
// Trocar só a hora. A Cakto usa Navigation Timing para detectar a recarga.
async function ajustarHora(page, instante) {
  await page.evaluate(t => { sessionStorage.horaTeste = String(t) }, instante)
}

// A única chamada externa permitida é o GET do script oficial.
// As chamadas da Cakto são inspecionadas antes da rede. Não emitir nem
// confirmar pagamentos, mesmo quando o teste aponta para a página pública.
async function abrir(browser, caminho, metodo) {
  const page = await browser.newPage({hasTouch:true, reducedMotion:'reduce', locale:'pt-BR', serviceWorkers:'block'})
  page.setDefaultTimeout(9000)
  await page.addInitScript(t => {
    Date.now = () => Number(sessionStorage.horaTeste || t)
  }, inicio)
  const pedidos = []
  const erros = []
  const destinos = []
  let scripts = 0
  page.on('pageerror', e => erros.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') erros.push(m.text())
  })
  let soltar
  const pendente = new Promise(resolve => { soltar = resolve })
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.origin === base) return route.continue()
    if (request.method() === 'GET' && url.href === sdk) {
      scripts++
      return route.continue()
    }
    if (url.origin === api && metodo && url.pathname === '/api/product/upsell/33fxi5o/' && request.method() === 'GET') {
      assert.equal(url.searchParams.get('upsellToken'),token)
      return route.fulfill({headers:{'Access-Control-Allow-Origin':base},json:{paymentMethod:metodo,calculatedInstallments:[{installment:1,value:8}]}})
    }
    if (url.origin === api && metodo && url.pathname === '/api/payment/upsell/33fxi5o/' && request.method() === 'POST') {
      pedidos.push({dados:request.postDataJSON(),chave:request.headers()['x-idempotency-key']})
      await pendente
      return route.abort()
    }
    if (request.isNavigationRequest()) {
      destinos.push(url.origin + url.pathname)
      return route.fulfill({status:204})
    }
    erros.push(request.method()+' '+url.origin+url.pathname)
    return route.abort()
  })
  const resposta = await page.goto(base + caminho)
  assert.equal(resposta.status(),200)
  assert.match(resposta.headers()['x-robots-tag'],/noindex/)
  await page.waitForSelector('time')
  await page.evaluate(() => document.fonts.ready)
  return {page,pedidos,destinos,scripts:()=>scripts,async fechar(){
    await page.close()
    soltar()
    assert.deepEqual(erros,[])
  }}
}

async function conferir(caso,tipo) {
  const {page}=caso
  await page.waitForSelector('cakto-upsell-accept:defined button',{state:'attached'})
  assert.equal(caso.scripts(),1)
  assert.equal(await page.locator('cakto-upsell-buttons:defined').count(),1)
  assert.equal(await page.locator('cakto-upsell-reject:defined').getAttribute('upsell-reject-url'),'members_area')
  const atributos = {'offer-type':tipo,'offer-id':'33fxi5o','bg-color':'#0f7865','text-color':'#ffffff',
    'app-base-url':'https://app.cakto.com.br','upsell-accept-url':'members_area','upsell-reject-url':'members_area'}
  for(const [nome,valor] of Object.entries(atributos)) assert.equal(await page.getAttribute('.accept',nome),valor)
  assert.equal(await page.innerText('.price strong'),'R$ 8,99')
  assert.match(await page.getAttribute('footer a','href'),/^https:\/\/wa.me\/5522992652097/)
}

async function testarLayout(browser,tipo) {
  const url='/?tipo='+tipo+'&utm_source=teste&abc=1&abc=2&x=%2B%3D#fim'
  const caso=await abrir(browser,url)
  const {page}=caso
  await conferir(caso,tipo)
  assert.equal(page.url(),base+url)
  assert.equal(await page.locator('#decisao').evaluate(el=>el.inert),true)
  await ajustarHora(page,inicio+1000)
  await page.waitForFunction(()=>document.querySelector('time').textContent==='09:59')
  for(const [width,height] of tamanhos) {
    await page.setViewportSize({width,height})
    await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(resolve))
      await document.querySelector('.scene img').decode()
    })
    const m=await page.evaluate(()=>{
      const rect=el=>el.getBoundingClientRect()
      const a=rect(document.querySelector('.accept').shadowRoot.querySelector('button'))
      const r=rect(document.querySelector('.decline').shadowRoot.querySelector('button'))
      return [document.documentElement.scrollWidth, a.bottom, r.height, r.top, document.querySelector('img').naturalWidth]
    })
    console.log(tipo,width,...m.map(Math.round))
    assert.ok(m[0]<=width && m[1]<=height && m[2]>=44 && m[3]>m[1] && m[4]>0)
    if (tipo==='upsell') await page.screenshot({path:'test-results/'+(process.env.BROWSER || 'chrome')+'-'+width+'.png',fullPage:true})
  }
  for (const seletor of ['.accept button','.decline button']) await page.locator(seletor).tap({force:true})
  assert.deepEqual(caso.pedidos,[])
  assert.deepEqual(caso.destinos,[])
  await ajustarHora(page,inicio+90000)
  await page.reload()
  await page.waitForSelector('time')
  assert.equal(await page.innerText('time'),'08:30')
  assert.equal(caso.scripts(),2)
  await page.tap('.legal')
  assert.equal(await page.innerText('dialog h2'),'Aviso legal e privacidade')
  await page.tap('dialog button')
  await caso.fechar()
}

async function testarFluxo(browser,tipo,metodo) {
  const param = tipo==='upsell' ? 'upsellToken='+token : 'upsell_token='+Buffer.from(token).toString('base64url')+'&upsell_token_format=b64url'
  const caso=await abrir(browser,'/?tipo='+tipo+'&'+param+'&utm_source=teste&abc=1&abc=2#fim',metodo)
  const {page,pedidos,destinos}=caso
  await conferir(caso,tipo)
  assert.equal(page.url(),base+'/?tipo='+tipo+'&utm_source=teste&abc=1&abc=2#fim')
  await page.waitForSelector('#decisao:not([inert])')
  if (metodo==='recusar') {
    await ajustarHora(page,inicio+600000)
    await page.waitForSelector('.ended')
    await page.reload()
    await page.waitForSelector('#decisao:not([inert])')
    assert.equal(await page.innerText('time'),'00:00')
    await page.locator('.accept button').evaluate(el=>el.click())
    await page.tap('.decline button',{noWaitAfter:true})
    await page.waitForTimeout(200)
    assert.deepEqual(destinos,['https://app.cakto.com.br/auth/login/'])
    assert.deepEqual(pedidos,[])
  } else {
    await ajustarHora(page,inicio+90000)
    await page.reload()
    await page.waitForSelector('#decisao:not([inert])')
    await page.waitForSelector('time')
    assert.equal(await page.innerText('time'),'08:30')
    await page.locator('.accept button').first().tap()
    await page.locator('.accept button').first().evaluate(el=>el.click())
    await page.waitForTimeout(400)
    assert.equal(pedidos.length,1)
    assert.ok(pedidos[0].chave)
    assert.equal(pedidos[0].dados.upsellToken,token)
    assert.equal(pedidos[0].dados.offerType,tipo)
    assert.equal(pedidos[0].dados.checkoutUrl,page.url())
    await ajustarHora(page,inicio+600000)
    await page.waitForSelector('.ended')
    await page.locator('.decline button').evaluate(el=>el.click())
    assert.equal(await page.locator('.accept button').first().evaluate(el=>el.disabled),true)
    assert.equal(pedidos.length,1)
    assert.deepEqual(destinos,[])
  }
  await caso.fechar()
  console.log(tipo,metodo,'OK')
}

async function testar() {
  mkdirSync('test-results',{recursive:true})
  const browser=process.env.BROWSER==='webkit'?await webkit.launch():await chromium.launch({channel:'chrome'})
  try {
    for(const tipo of ['upsell','downsell']) {
      await testarLayout(browser,tipo)
      for(const metodo of ['recusar','credit_card','pix']) await testarFluxo(browser,tipo,metodo)
    }
    for (const tipo of ['upsell','downsell']) {
      const caso=await abrir(browser,'/'+tipo+(remoto?'':'.html'))
      await conferir(caso,tipo)
      await caso.fechar()
    }
    for(const url of ['/','/?tipo=outro','/?tipo=upsell&tipo=downsell']) {
      const caso=await abrir(browser,url)
      assert.equal(caso.scripts(),0)
      assert.equal(await caso.page.locator('#decisao').evaluate(el=>el.inert),true)
      await caso.fechar()
    }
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
      const headers = Object.fromEntries(require('../vercel.json').headers[0].headers.map(h => [h.key,h.value]))
      res.writeHead(200, { ...headers, 'Content-Type': tipos[extname(file)] }).end(data)
    } catch { res.writeHead(404).end() }
  })
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  base = 'http://127.0.0.1:' + server.address().port
  try { await testar() } finally { server.close() }
}
executar().catch(error => { console.error(error); process.exitCode=1 })
