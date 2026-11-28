import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

const output = resolve('artifacts')
await mkdir(output, { recursive: true })
const run = await mkdtemp(resolve(output, 'browser-'))
const browserPath = process.env.STUDYFLOW_EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const python = process.env.STUDYFLOW_PYTHON || resolve('backend/.venv/Scripts/python.exe')
const apiPort = 18991
const webPort = 18992
const debugPort = 18993
const web = `http://127.0.0.1:${webPort}`
const services = []

function launch(name, command, parameters, cwd, env = {}) {
  const child = spawn(command, parameters, { cwd, windowsHide: true, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
  let logs = ''
  child.stdout.on('data', (data) => { logs += data })
  child.stderr.on('data', (data) => { logs += data })
  child.on('error', (error) => { logs += error.message })
  services.push({ child, name, logs: () => logs })
  return child
}

async function until(action, label, timeout = 15000) {
  const deadline = Date.now() + timeout
  let cause
  while (Date.now() < deadline) {
    try {
      const result = await action()
      if (result) return result
    } catch (error) { cause = error }
    await pause(125)
  }
  throw new Error(`Timed out: ${label}`, { cause })
}

let socket
try {
  const db = resolve(run, 'test.db')
  launch('api', python, ['-m', 'uvicorn', 'main:app', '--port', String(apiPort)], 'backend', { STUDYFLOW_DB: db, STUDYFLOW_ORIGINS: web })
  launch('vite', process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], '.', { VITE_API_URL: `http://127.0.0.1:${apiPort}` })
  await until(async () => (await fetch(`http://127.0.0.1:${apiPort}/health`)).ok, 'API health')
  await until(async () => (await fetch(web)).ok, 'Vite health')
  launch('edge', browserPath, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', `--user-data-dir=${resolve(run, 'profile')}`, `--remote-debugging-port=${debugPort}`, 'about:blank'], '.')
  const target = await until(async () => {
    const tabs = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()
    return tabs.find((tab) => tab.type === 'page')
  }, 'Edge startup')
  socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  const pending = new Map()
  const exceptions = []
  const failed = []
  let sequence = 0
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    const callback = pending.get(message.id)
    if (callback) {
      pending.delete(message.id)
      if (message.error) callback.reject(new Error(message.error.message))
      else callback.resolve(message.result)
    }
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text)
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') exceptions.push(message.params.entry.text)
    if (message.method === 'Network.responseReceived') {
      const { response } = message.params
      if (response.url.startsWith(web) || response.url.includes(`:${apiPort}/`)) {
        if (response.status >= 400) failed.push([response.status, response.url])
      }
    }
  })
  function command(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++sequence
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })
  }
  async function js(functionSource, ...args) {
    const result = await command('Runtime.evaluate', {
      expression: `(${functionSource})(...${JSON.stringify(args)})`, returnByValue: true, awaitPromise: true,
    })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    return result.result.value
  }
  const text = (value) => until(() => js((needle) => document.body.innerText.includes(needle), value), value)
  const click = (value) => js((needle) => {
    const node = [...document.querySelectorAll('a, button')].find((item) => item.textContent.trim() === needle && item.getClientRects().length)
    if (!node) throw new Error('Control not found: ' + needle)
    node.click()
  }, value)
  const fill = (selector, value) => js((selector, value) => {
    const node = document.querySelector(selector)
    if (!node) throw new Error('Input not found: ' + selector)
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value').set.call(node, value)
    node.dispatchEvent(new Event(node.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
  }, selector, value)
  const screenshot = async (name) => {
    const result = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    await writeFile(resolve(output, name), Buffer.from(result.data, 'base64'))
  }

  await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable', 'Log.enable'].map((method) => command(method)))
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await command('Page.navigate', { url: `${web}/#/register` })
  await text('创建账号')
  await fill('[name=username]', 'browser-test')
  await fill('[name=password]', 'browser-only-passphrase')
  await click('注册')
  await text('欢迎回来')
  await click('查看学习任务 →')
  await text('新建任务')
  await click('＋ 新建任务')
  await fill('[name=title]', '浏览器回归任务')
  await fill('[name=category]', '数学')
  const blockedEndpoint = `http://127.0.0.1:${apiPort}/tasks`
  await command('Network.setBlockedURLs', { urls: [blockedEndpoint] })
  await click('保存任务')
  await text('无法连接服务器')
  assert.equal(await js(() => document.querySelector('[name=title]').value), '浏览器回归任务')
  await command('Network.setBlockedURLs', { urls: [] })
  await click('保存任务')
  await text('浏览器回归任务')
  await fill('[type=search]', '不存在的任务名')
  await text('当前没有符合条件的任务')
  await fill('[type=search]', '')
  await click('完成')
  await text('重新开启')
  await command('Page.reload')
  await text('重新开启')
  await click('删除')
  await click('确认删除')
  await text('撤销删除')
  await click('撤销删除')
  await text('浏览器回归任务')
  await click('编辑')
  await fill('[name=title]', '更新后的回归任务')
  await click('保存任务')
  await text('更新后的回归任务')
  await click('▦学习日历')
  await text('本周学习概览')
  await click('上个月')
  await click('回到今天')
  await click('◎学习目标')
  await text('今日学习打卡')
  await fill('[name=daily]', '45')
  await click('保存目标')
  await text('/ 45 分钟')
  await fill('[name=note]', '浏览器打卡')
  await click('记录打卡')
  await text('更新打卡')
  await click('◷番茄钟')
  await fill('.timer input[type=number]', '1')
  await click('开始')
  await click('暂停')
  await command('Page.reload')
  await text('继续')
  await click('继续')
  await text('暂停')
  // Advance the page clock within the server's timestamp tolerance.
  await js(() => {
    const actualNow = Date.now.bind(Date)
    Date.now = () => actualNow() + 65000
  })
  await text('专注结束，记录已保存')
  await click('≡学习历史')
  await text('浏览器打卡')
  await text('1 分钟')
  await click('⌂学习仪表盘')
  await text('月度学习统计')
  await screenshot('dashboard-desktop.png')
  await click('深色模式')
  await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
  await command('Page.reload')
  await text('浅色模式')
  assert.equal(await js(() => document.documentElement.dataset.theme), 'dark')
  assert.equal(await js(() => document.documentElement.scrollWidth <= innerWidth), true, 'Mobile page overflow')
  await screenshot('dashboard-mobile-dark.png')
  await js(() => document.querySelector('.menu-toggle').click())
  await click('⚙个人设置')
  await text('数据备份与恢复')
  await fill('[name=display_name]', '测试学习者')
  await click('保存资料')
  await text('已保存')
  await js(() => { location.hash = '/unknown' })
  await text('404 · 页面未找到')
  await click('退出')
  await text('登录 StudyFlow')
  await fill('[name=username]', 'browser-test')
  await fill('[name=password]', 'browser-only-passphrase')
  await click('登录')
  await text('欢迎回来')

  assert.deepEqual(failed, [], 'Failed HTTP responses')
  const unexpectedErrors = exceptions.filter((error) => !error.includes('net::ERR_BLOCKED_BY_CLIENT'))
  assert.deepEqual(unexpectedErrors, [], 'Unexpected browser errors')
  const database = await readFile(db)
  assert.ok(database.length > 0)
  console.log('Browser E2E passed: registration, task CRUD, search, refresh, habit, timer recovery and completion, history, dark mobile, logout and login.')
} finally {
  socket?.close()
  for (const { child, name, logs } of services) {
    child.kill()
    await writeFile(resolve(run, `${name}.log`), logs())
  }
}
