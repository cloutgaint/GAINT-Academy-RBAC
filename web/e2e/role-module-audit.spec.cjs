const { test, expect } = require('@playwright/test');

const fs = require('node:fs/promises');
const path = require('node:path');
const visual = process.env.ACADEMY_VISUAL_AUDIT === '1';
async function capture(page, info, name) {
  if (!visual) return;
  const target = info.outputPath('visual', name+'.png');
  await fs.mkdir(path.dirname(target), {recursive:true});
  await page.screenshot({path:target, animations:'disabled', timeout:10000});
}

const roles = ['ADMIN','FACULTY','STUDENT','PARENT','ACCOUNTS','HR','CAMPUS','AUDITOR'];
const widths = [320, 360, 390, 768, 844, 1024, 1440, 1920];

for (const edition of ['school','college','university']) {
  for (const role of roles) {
    test(`${edition} / ${role} — authorized module audit`, async ({ page }, info) => {
      test.setTimeout(visual ? 1200000 : 600000);
      const prefix = `ACADEMY_${edition.toUpperCase()}_${role}_`;
      const email = process.env[prefix+'EMAIL'];
      const password = process.env[prefix+'PASSWORD'];
      expect(Boolean(email && password), 'Missing isolated test credentials: '+prefix).toBe(true);
      await page.setViewportSize({width:1440,height:900});
      await page.goto('/?institution='+edition);
      await page.getByLabel('Email address').fill(email);
      await page.locator('#login-password').fill(password);
      const navigation = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/navigation' && r.ok());
      await page.getByRole('button',{name:'Sign in',exact:true}).click();
      await navigation;
      await expect(page.locator('.shell')).toHaveClass(new RegExp(edition+'-web'));
      await expect(page.locator('.premium-role-dashboard')).toBeVisible();
      if (visual) {
        for (const width of [320,390,768,1440]) {
          await page.setViewportSize({width,height:width<=390?740:900});
          const toggle = page.locator('.'+edition+'-theme-toggle');
          for (const dark of [false,true]) {
            if (await toggle.getAttribute('aria-pressed') !== String(dark)) await toggle.click();
            await expect(toggle).toHaveAttribute('aria-pressed',String(dark));
            await capture(page,info,'dashboard-'+width+'-'+(dark?'dark':'light'));
          }
        }
        const language = page.locator('.language-choice select');
        for (const width of [390,1440]) {
          await page.setViewportSize({width,height:width===390?740:900});
          for (const lang of ['te','hi']) {
            await language.selectOption(lang);
            await expect(language).toHaveValue(lang);
            await expect(page.locator('.premium-role-dashboard')).toBeVisible();
            await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
            await capture(page,info,'dashboard-'+width+'-'+lang);
          }
        }
        await language.selectOption('en');
        await expect(language).toHaveValue('en');
        await page.setViewportSize({width:1440,height:900});
        const toggle = page.locator('.'+edition+'-theme-toggle');
        if (await toggle.getAttribute('aria-pressed') === 'true') await toggle.click();
      }
      const nav = page.getByRole('navigation',{name:'Role navigation'});
      await expect.poll(()=>nav.getByRole('button').count()).toBeGreaterThan(1);
      const modules = (await nav.getByRole('button').allTextContents()).map(x=>x.trim()).filter(x=>x && x!=='Dashboard');
      const main = page.locator('#main-content');
      const results = [];
      const diagnostics = [];
      let currentModule = 'Dashboard';
      page.on('pageerror', error => diagnostics.push({module:currentModule,type:'pageerror',message:error.message}));
      page.on('console', message => {
        if (message.type() === 'error') diagnostics.push({module:currentModule,type:'console',message:message.text()});
      });
      page.on('response', response => {
        const url = new URL(response.url());
        if (url.pathname.startsWith('/api/') && response.status() >= 400) {
          diagnostics.push({module:currentModule,type:'api',status:response.status(),path:url.pathname,method:response.request().method()});
        }
      });
      page.on('requestfailed', request => {
        const url = new URL(request.url());
        if (url.pathname.startsWith('/api/') && !/ERR_ABORTED/.test(request.failure()?.errorText || '')) {
          diagnostics.push({module:currentModule,type:'network',path:url.pathname,message:request.failure()?.errorText});
        }
      });
      for (const [index,name] of modules.entries()) {
        const result = {module:name, widths:[], controls:0, failures:[]};
        results.push(result);
        currentModule = name;
        try {
          await page.setViewportSize({width:1440,height:900});
          const button = nav.getByRole('button',{name,exact:true});
          await button.click({timeout:10000});
          await expect(button).toHaveAttribute('aria-current','page');
          await expect(main).toHaveAttribute('aria-label',name);
          await expect(main.locator('[aria-busy="true"]')).toHaveCount(0);
          await expect.poll(async()=> (await main.innerText()).trim().length).toBeGreaterThan(0);
          const toggle = page.locator('.'+edition+'-theme-toggle');
          const shell = page.locator('.shell');
          result.themes = [];
          for (const width of [1440,390]) {
            await page.setViewportSize({width,height:width === 844 ? 390 : width <= 390 ? 740 : 900});
            for (const dark of [false,true]) {
              if (await toggle.getAttribute('aria-pressed') !== String(dark)) await toggle.click({timeout:5000});
              await expect(toggle).toHaveAttribute('aria-pressed',String(dark));
              if (dark) await expect(shell).toHaveClass(new RegExp(edition+'-dark'));
              else await expect(shell).not.toHaveClass(new RegExp(edition+'-dark'));
              await expect(main).toHaveAttribute('aria-label',name);
              await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),{timeout:2500}).toBe(true);
              await capture(page,info,'module-'+String(index+1).padStart(2,'0')+'-'+name.replace(/[^a-z0-9]+/gi,'-').slice(0,60)+'-'+width+'-'+(dark?'dark':'light'));
              if (visual) {
                const contrast = await main.evaluate(root => {
                  const rgb = value => {const m=value.match(/^rgba?\(([^)]+)\)$/);if(!m)return null;const v=m[1].split(',').map(Number);return v.length>=3&&v.every(Number.isFinite)?v:null};
                  const lum = c => c.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
                  const findings=[];
                  for(const el of root.querySelectorAll('h1,h2,h3,p,label,button,small,th,td')){
                    if(!el.getClientRects().length||!el.textContent.trim()||el.children.length||el.disabled||el.closest('[aria-disabled="true"]'))continue;
                    const style=getComputedStyle(el),fg=rgb(style.color);
                    if(!fg||(fg[3]??1)!==1)continue;
                    let bg=null,unsupported=false;
                    for(let node=el;node;node=node.parentElement){
                      const cs=getComputedStyle(node),c=rgb(cs.backgroundColor);
                      if(cs.backgroundImage!=='none'||Number(cs.opacity)!==1){unsupported=true;break}
                      if(c&&(c[3]??1)===1){bg=c;break}
                      if(c&&(c[3]??1)>0){unsupported=true;break}
                    }
                    if(unsupported||!bg)continue;
                    const a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
                    const size=parseFloat(style.fontSize),large=size>=24||(size>=18.67&&Number(style.fontWeight)>=700);
                    if(ratio<(large?3:4.5))findings.push({tag:el.tagName.toLowerCase(),ratio:Number(ratio.toFixed(2)),required:large?3:4.5,color:style.color,background:bg.slice(0,3)});
                  }
                  return findings;
                });
                result.contrast ||= [];
                result.contrast.push({width,dark,findings:contrast});
              }
              result.themes.push({width,dark});
            }
          }
          await page.setViewportSize({width:1440,height:900});
          if (await toggle.getAttribute('aria-pressed') === 'true') await toggle.click({timeout:5000});
          // Read-only table and pagination checks at desktop width.
          result.tables = await main.locator('table').evaluateAll(tables => tables.filter(t=>t.getClientRects().length).map(t=>({
            headers: t.querySelectorAll('thead th').length,
            rows: t.querySelectorAll('tbody tr').length,
            contained: t.getBoundingClientRect().right <= innerWidth+1 || Boolean(t.closest('.table-scroll,.table-wrap,[class*="overflow-x"]')),
          })));
          expect(result.tables.filter(t=>!t.contained), 'Uncontained tables').toEqual([]);
          const pagination = main.locator('.record-pagination:visible');
          result.pagination = [];
          for (const pager of await pagination.all()) {
            const next = pager.getByRole('button',{name:'Next',exact:true});
            const previous = pager.getByRole('button',{name:'Previous',exact:true});
            if (await next.count() !== 1 || await previous.count() !== 1) continue;
            const before = await pager.innerText();
            const canAdvance = await next.isEnabled();
            result.pagination.push({before,canAdvance});
            if (canAdvance) {
              await next.click({timeout:5000});
              await expect.poll(()=>pager.innerText()).not.toBe(before);
              await expect(previous).toBeEnabled();
              await previous.click({timeout:5000});
              await expect.poll(()=>pager.innerText()).toBe(before);
            }
          }
          for (const width of widths) {
            await page.setViewportSize({width,height:width === 844 ? 390 : width <= 390 ? 740 : 900});
            try {
              await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),{timeout:2500}).toBe(true);
              // Read-only audit: do not submit forms or change seeded records.
              const controls = await main.locator('form input:not([type=hidden]), form select, form textarea').evaluateAll(elements => elements.filter(el => {
                const rect = el.getBoundingClientRect();
                return rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== 'hidden';
              }).map(el => {
                const rect = el.getBoundingClientRect();
                const container = el.closest('.table-scroll,.table-wrap');
                return {
                  tag: el.tagName.toLowerCase(), type: el.type, name: el.name || el.id || '',
                  required: el.required, disabled: el.disabled,
                  labelled: Boolean(el.labels?.length || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')),
                  outsideViewport: !container && (rect.left < -1 || rect.right > innerWidth + 1),
                  ...(!container && (rect.left < -1 || rect.right > innerWidth + 1) ? { label: el.labels?.[0]?.innerText || el.getAttribute('aria-label') || '', placeholder: el.placeholder || '', bounds: {left:rect.left,right:rect.right,width:rect.width}, ancestors: Array.from((function*(){let p=el;while(p && p.id!=='main-content'){yield p;p=p.parentElement;}})()).slice(0,8).map(p=>{const b=p.getBoundingClientRect(),s=getComputedStyle(p);return {tag:p.tagName,classes:p.className,left:b.left,right:b.right,width:b.width,display:s.display,minWidth:s.minWidth,grid:s.gridTemplateColumns,flexBasis:s.flexBasis};}) } : {}),
                };
              }));
              result.controls = Math.max(result.controls, controls.length);
              result.formAudit ||= [];
              result.formAudit.push({width, controls});
              const overflowing = controls.filter(c=>c.outsideViewport);
              expect(overflowing, 'Form controls outside viewport').toEqual([]);
              if (width <= 390) {
                const spacing = await page.evaluate(() => {
                  const nav = document.querySelector('.mobile-tabbar');
                  const main = document.querySelector('#main-content');
                  if (!nav || !main || !nav.getClientRects().length || getComputedStyle(nav).position !== 'fixed') return null;
                  return {navigation:nav.getBoundingClientRect().height,padding:parseFloat(getComputedStyle(main).paddingBottom)};
                });
                if (spacing) expect(spacing.padding, 'Content clearance for fixed mobile navigation').toBeGreaterThanOrEqual(spacing.navigation);
              }
              result.accessibility ||= [];
              if (width === 390 || width === 1440) {
                result.accessibility.push({width, unlabelledControls:controls.filter(c=>!c.labelled), unnamedButtons:await main.getByRole('button',{name:'',exact:true}).count()});
              }
              result.widths.push(width);
            } catch(error) {
              result.failures.push('Viewport '+width+': '+error.message);
              await info.attach('module-'+index+'-width-'+width,{body:await page.screenshot(),contentType:'image/png'});
            }
          }
        } catch(error) {
          result.failures.push(error.message);
          await info.attach('module-'+index+'-failure',{body:await page.screenshot(),contentType:'image/png'});
        }
      }
      await info.attach('module-audit',{body:JSON.stringify(results,null,2),contentType:'application/json'});
      await info.attach('browser-diagnostics',{body:JSON.stringify(diagnostics,null,2),contentType:'application/json'});
      const critical = diagnostics.filter(d=>d.type==='pageerror'||d.type==='network'||(d.type==='api'&&d.status>=500));
      expect.soft(critical, 'Unhandled browser errors, network failures and API 5xx').toEqual([]);
      expect(results.flatMap(r=>r.failures.map(f=>r.module+': '+f))).toEqual([]);
    });
  }
}
