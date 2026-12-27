"""Run with python tests/career.py and Playwright installed. Uses an isolated browser profile."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import shutil

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

web=Path(__file__).resolve().parents[1]/'expense-case'
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(web)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    p=browser.new_page(viewport={'width':375,'height':820})
    p.set_default_timeout(3200)
    p.route('https://**',lambda route:route.abort())
    p.add_init_script('Math.random=()=>0')
    p.clock.set_fixed_time('2026-12-07T10:00:00Z')
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto(base+'index.html#case')
    click=lambda key:p.locator('[data-action="'+key+'"]').first.click()
    run=p.evaluate
    submit=lambda:p.locator('#modal form .primary').last.click()
    def go(path):
        run("location.hash='"+path+"'")
        p.wait_for_function("location.hash==='#"+path+"'")
        p.wait_for_timeout(60)
    p.locator('.file-link').click()
    assert p.locator('.job').count()>=3
    click('job-swap:0')
    submit()
    assert run('state.career.week.replaced') and not p.locator('[data-action^="job-swap"]').count()
    p.reload()
    assert run('state.career.week.replaced')
    for width in (320,375,430,990):
        p.set_viewport_size({'width':width,'height':800})
        for tab in ('medals','history','rules','jobs'):
            go('case/detective/'+tab)
            assert run('document.documentElement.scrollWidth<=innerWidth'),(width,tab)
    go('case/detective/medals')
    assert p.locator('.medal-tile').count()==25
    click('medal:24')
    assert 'Правая рука' in p.locator('#modal-title').inner_text()
    click('dismiss')
    go('budget')
    click('add')
    p.fill('#modal [name=amount]','123')
    p.fill('#modal [name=time]','15:00')
    p.fill('#modal [name=note]','Обед')
    submit()
    assert run('state.career.xp')==24
    click('edit-expense:10')
    submit()
    assert run('state.career.xp')==24
    click('income')
    p.fill('#modal [name=amount]','1500')
    submit()
    assert run('state.career.xp')==39
    go('notes')
    click('new-note')
    p.fill('#modal [name=title]','Встреча')
    p.fill('#modal [name=body]','Сверить счета с бухгалтером')
    submit()
    click('new-checklist')
    p.fill('#modal [name=title]','Список')
    p.fill('#modal [name=task]','Проверить')
    submit()
    for _ in range(3):p.locator('[data-task-index]').click()
    assert run('state.career.xp')==108,run('state.career.log')
    go('budget/debts')
    click('add-debt')
    p.fill('#modal [name=name]','Кредит')
    p.fill('#modal [name=amount]','500')
    p.check('#modal [name=reminderEnabled]')
    p.select_option('#modal [name=reminderDay]','10')
    submit()
    click('pay-debt:0')
    p.fill('#modal [name=amount]','500')
    submit()
    assert run('state.career.xp')==853,run('state.career.log')
    go('case')
    run('state.ignoreDecisionDate=true')
    p.click('#report')
    click('closeCase')
    p.locator('[name=culprit][value="0"]').check(force=True)
    submit()
    submit()
    assert run('!!(state.career.medals[3] && state.career.medals[8])')
    assert run('state.career.rank')>=2
    go('case/detective')
    for _ in range(2):
        click('active-case-report')
        submit()
        with p.expect_download():
            p.click('[data-report-format=xlsx]')
        p.wait_for_selector('#report-status:has-text("сохранён")')
        click('dismiss')
    assert run('state.career.c.report')==1
    go('archive/0')
    click('export-week:0')
    with p.expect_download():
        p.click('[data-report-format=xlsx]')
    p.wait_for_selector('#report-status:has-text("сохранён")')
    click('dismiss')
    assert run('state.career.c.report')==2
    go('settings')
    p.locator('summary:has-text("Резервная копия")').click()
    before=run('state.career.xp')
    with p.expect_download() as download:
        click('backup-export')
    payload=download.value.path().read_bytes()
    assert run('state.career.xp')==before+50
    click('backup-import')
    p.set_input_files('#modal [type=file]',{'name':'backup.json','mimeType':'application/json','buffer':payload})
    with p.expect_navigation():submit()
    assert run('state.career.xp')==before
    assert run('profileStore.profiles().length')==2
    assert run("JSON.parse(localStorage['expense-case-v1']).career.xp")==before+50
    print('Mobile layouts, operations, notes, debt, case, reports, profile isolation and backup passed')
    # Fresh profile and a simulated Monday through the following month.
    run("profileStore.clearActive(blankProfile())")
    p.reload()
    go('case/detective')
    click('quiet-day')
    assert run('state.career.xp')==30
    p.reload()
    assert run('state.career.xp')==30
    for d in range(8,14):
        p.clock.set_fixed_time(f'2026-12-{d:02}T10:00:00Z')
        p.reload()
        click('quiet-day')
    assert run('state.career.streak')==7
    assert run('state.career.xp')==1690,run('state.career.log')
    run('career.event("detail",5);career.event("single");save();save()')
    assert run('state.career.xp')==2260,run('state.career.log')
    p.clock.set_fixed_time('2026-12-14T10:00:00Z')
    p.reload()
    assert run('state.career.perfect')==1
    assert run('state.career.week.start')=='2026-12-14'
    run("""for(let n=0;n<6;n++){
        const e={week:n,day:0,cat:0,account:0,amount:42};
        const r={week:n,leaders:[{i:0}],version:[1]};
        career.decision(r,{entries:[e],reports:[r]});
    } save()""")
    assert run('state.career.week.c.fine')==200
    assert run('state.career.rank')==2
    go('settings')
    p.locator('summary:has-text("Досье детектива")').click()
    p.uncheck('#career-settings [name=fines]')
    p.fill('#career-settings [name=limit]','250')
    p.click('#career-settings .primary')
    old=run('state.career.xp')
    p.clock.set_fixed_time('2027-01-03T10:00:00Z')
    p.reload()
    assert run('state.career.month.start')=='2027-01-01'
    assert run('state.career.xp')==old
    assert run('career.valid(state.career)')
    # A Sunday with no eligible prediction, debts, prior spending or outstanding tasks.
    run('const empty=blankProfile();empty.start--;profileStore.clearActive(empty)')
    p.reload()
    go('case/detective')
    assert run("state.career.week.picks[2]")==10
    assert 'Бумажная работа' in p.locator('.tier-2').inner_text()
    run('profileStore.setTheme("dark")')
    p.set_viewport_size({'width':320,'height':750})
    for tier,n in enumerate([10,10,11,8]):
        for i in range(n):
            run(f'state.career.{"month" if tier==3 else "week"}.picks[{tier}]={i};render()')
            assert run('document.documentElement.scrollWidth<=innerWidth'),(tier,i)
    assert run('career.valid(state.career)')
    assert not run('career.valid({...state.career,week:{}})')
    assert run('career.valid(undefined)')
    # Four consecutive perfect weeks including a month change.
    p.clock.set_fixed_time('2027-01-04T10:00:00Z')
    run('profileStore.clearActive(blankProfile())')
    p.reload()
    for d in [11,18,25]:
        run('career.event("detail",5);career.event("quiet",2);career.event("single");save()')
        p.clock.set_fixed_time(f'2027-01-{d}T10:00:00Z')
        p.reload()
    run('career.event("detail",5);career.event("quiet",2);career.event("single");save()')
    assert run('!!state.career.medals[24]')
    p.clock.set_fixed_time('2027-02-01T10:00:00Z')
    p.reload()
    assert run('state.career.log.filter(l=>l.label.includes("Правая рука")).length')==1
    assert not errors,errors
    print('Streaks, weekly premium, fines, rollover and settings passed')
    browser.close()
server.shutdown()
