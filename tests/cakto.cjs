const assert = require('node:assert/strict')
const { chromium, webkit } = require('playwright')
const { createServer } = require('node:http')
const { mkdirSync, readFileSync } = require('node:fs')
const { extname } = require('node:path')
const config = require('../vercel.json')
const sdk = 'https://caktoscripts.nyc3.cdn.digitaloceanspaces.com/upsell.js'
const tamanhos = [[360,640],[375,667],[390,844],[393,852],[412,915],[430,932],[768,1024],[1366,768],[1440,900]]

async function servidorLocal() {
  const tipos = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2'}
  const cabecalhos = Object.fromEntries(config.headers.flatMap(item => item.headers).map(h => [h.key,h.value]))
  const server = createServer((req,res) => {
    const caminho = new URL(req.url, 'http://localhost').pathname
    const arquivo = caminho === '/' ? '/index.html' : ['/upsell','/downsell'].includes(caminho) ? caminho+'.html' : caminho
    if (!/^\/[a-z0-9./-]+$/i.test(arquivo) || arquivo.includes('..') || !tipos[extname(arquivo)]) return res.writeHead(404).end()
    try {
      const conteudo = readFileSync('dist'+arquivo)
      res.writeHead(200, {...cabecalhos,'Content-Type':tipos[extname(arquivo)]}).end(conteudo)
    } catch { res.writeHead(404).end() }
  })
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  return server
}

// Apenas acessos anônimos. Sem dados de compra, sem clicar no aceite,
// sem fabricar respostas. Navegação da recusa pelo próprio script oficial.
async function verificar(browser, base, caminho, tipo, opcoes={}) {
  const page = await browser.newPage({hasTouch:true,reducedMotion:'reduce',locale:'pt-BR',serviceWorkers:'block'})
  const erros = []
  const documentos = []
  let scripts = 0
  page.setDefaultTimeout(12000)
  await page.route('**/*', route => {
    const req = route.request()
    const url = new URL(req.url())
    if (req.method() !== 'GET' || url.hostname === 'api.cakto.com.br' || url.hostname === 'pay.cakto.com.br') {
      erros.push('Pedido inesperado '+req.method()+' '+url.origin)
      return route.abort()
    }
    if (url.href === sdk) scripts++
    if (req.isNavigationRequest()) documentos.push(url.origin+url.pathname)
    return route.continue()
  })
  page.on('pageerror', e => { if (page.url().startsWith(base)) erros.push(e.message) })
  page.on('console', m => { if (page.url().startsWith(base) && m.type()==='error') erros.push(m.text()) })
  if (opcoes.semArmazenamento) {
    await page.addInitScript(() => Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('Privado','SecurityError')}}))
  }
  try {
    const resp = await page.goto(base+caminho)
    assert.equal(resp.status(),200)
    assert.match(resp.headers()['cache-control'],/no-store/)
    assert.doesNotMatch(await resp.text(),/simulad|demonstração|previa\.js/i)
    await page.waitForFunction(()=>document.querySelector('.deadline').hidden || !document.querySelector('.deadline').classList.contains('pending'))
    assert.equal(await page.innerText('.price strong'),'R$ 8,99')
    assert.match(await page.getAttribute('footer a','href'),/^https:\/\/wa.me\/5522992652097/)
    if (!tipo) {
      assert.equal(scripts,0)
      assert.deepEqual(erros,[])
      return
    }
    await page.waitForSelector('cakto-upsell-reject:defined button',{state:'attached'})
    assert.equal(scripts,1)
    assert.equal(await page.locator('cakto-upsell-buttons:defined:not([inert])').count(),1)
    assert.equal(await page.locator('cakto-upsell-reject').getAttribute('upsell-reject-url'),'members_area')
    const atributos = {'offer-type':tipo,'offer-id':'33fxi5o','bg-color':'#0f7865','text-color':'#ffffff',
      'app-base-url':'https://app.cakto.com.br','upsell-accept-url':'members_area','upsell-reject-url':'members_area'}
    for (const [nome,valor] of Object.entries(atributos)) {
      assert.equal(await page.getAttribute('cakto-upsell-accept',nome),valor)
    }
    assert.equal(page.url(),base+caminho)
    assert.equal(await page.isEnabled('.accept button'),true)
    assert.equal(await page.isEnabled('.decline button'),true)
    assert.equal(await page.innerText('#modo'),'Pagamento via Cakto')
    if (opcoes.semArmazenamento) assert.equal(await page.locator('.deadline').isVisible(),false)
    if (opcoes.layout) {
      await page.evaluate(()=>document.fonts.ready)
      for (const [width,height] of tamanhos) {
        await page.setViewportSize({width,height})
        await page.evaluate(async()=>{await new Promise(resolve=>requestAnimationFrame(resolve)); await document.querySelector('img').decode()})
        const m=await page.evaluate(()=>{
          const a=document.querySelector('.accept').shadowRoot.querySelector('button').getBoundingClientRect()
          const r=document.querySelector('.decline').shadowRoot.querySelector('button').getBoundingClientRect()
          return [document.documentElement.scrollWidth, a.bottom, r.height, r.top, document.querySelector('img').naturalWidth]
        })
        assert.ok(m[0]<=width && m[1]<=height && m[2]>=44 && m[3]>m[1] && m[4]>0)
        await page.screenshot({path:'test-results/'+browser.browserType().name()+'-atual-'+width+'.png',fullPage:true})
      }
      const anterior = await page.innerText('time')
      await page.waitForFunction(s=>document.querySelector('time').textContent!==s, anterior)
      const antes = await page.innerText('time')
      await page.reload()
      await page.waitForSelector('time')
      await page.waitForSelector('cakto-upsell-reject:defined button')
      assert.equal(scripts,2)
      assert.ok((await page.innerText('time'))<=antes)
      assert.equal(page.url(),base+caminho)
    }
    if (opcoes.expirar) {
      await page.clock.setFixedTime(Date.now()+601000)
      await page.waitForSelector('.exclusive.ended')
      assert.equal(await page.innerText('time'),'00:00')
      assert.equal(await page.isDisabled('.accept button'),true)
      assert.equal(await page.isEnabled('.decline button'),true)
    }
    assert.deepEqual(erros,[])
    if (opcoes.recusar) {
      // Verificar a primeira navegação real, inclusive se houver redirecionamento de login.
      const navegacao = page.waitForRequest(r=>r.isNavigationRequest() && new URL(r.url()).origin!==base)
      await page.locator('.decline button').tap({noWaitAfter:true})
      const req = await navegacao
      assert.equal(req.method(),'GET')
      const url = new URL(req.url())
      assert.equal(url.origin,'https://app.cakto.com.br')
      assert.equal(url.pathname,'/auth/login/')
      const resposta = await req.response()
      assert.ok(resposta && resposta.status() < 400, 'Falha ao acessar o login da Cakto')
      console.log('Recusa oficial',url.origin+url.pathname,resposta.status())
    }
    assert.deepEqual(erros,[])
    console.log(caminho,'OK',opcoes)
  } finally { await page.close() }
}

async function executar() {
  mkdirSync('test-results',{recursive:true})
  const server = process.env.BASE_URL ? null : await servidorLocal()
  const base = process.env.BASE_URL || 'http://127.0.0.1:'+server.address().port
  const browser = process.env.BROWSER==='webkit'?await webkit.launch():await chromium.launch({channel:'chrome'})
  try {
    await verificar(browser,base,'/',null)
    for(const tipo of ['upsell','downsell']){
      await verificar(browser,base,'/?tipo='+tipo,tipo,{layout:tipo==='upsell',expirar:tipo==='downsell',recusar:true})
      await verificar(browser,base,'/'+tipo,tipo,{semArmazenamento:true})
    }
  } finally {
    await browser.close()
    server?.close()
  }
}
executar().catch(e=>{ console.error(e);process.exitCode=1 })
