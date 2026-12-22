const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({...((process.env.CHROMIUM_PATH)?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 let errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://fonts.googleapis.com/**',r=>r.abort());
 await page.route('https://fonts.gstatic.com/**',r=>r.abort());
 const base=process.env.SITE_URL||'http://127.0.0.1:8765/';
 await page.goto(base+'projects.html');await page.locator('.project-card').first().waitFor();
 assert.equal(await page.locator('.project-card').count(),4);
 await page.locator('#project-search').fill('grain');assert.equal(await page.locator('.project-card').count(),1);
 assert.match(page.url(),/q=grain/);await page.locator('#clear-filters').click();assert.equal(await page.locator('.project-card').count(),4);
 await page.locator('[data-filter=country]').selectOption('India');assert.equal(await page.locator('.project-card').count(),1);
 await page.getByText('View project',{exact:true}).click();await page.getByRole('heading',{name:'Cite this project'}).waitFor();
 assert.match(await page.locator('.citation').textContent(),/Low-Power Smart Agriculture/);
 assert.equal(await page.getByText('Community feedback is disabled on examples and test entries.').count(),1);
 // Mixed-case country values must yield a single selector entry and the same two cards.
 const data=require('../data/projects.json').map(p=>({...p}));
 data[1].country='  finland ';
 await page.route('**/data/projects.json',r=>r.fulfill({json:data}));
 await page.goto(base+'projects.html?country=finland');
 await page.locator('.project-card').first().waitFor();
 assert.equal(await page.locator('[data-filter=country]').inputValue(),'Finland');
 assert.equal(await page.locator('[data-filter=country] option[value=Finland]').count(),1);
 assert.equal(await page.locator('.project-card').count(),2);
 assert.deepEqual(await page.locator('.project-card .project-country').allTextContents(),['Finland','Finland']);
 await page.unroute('**/data/projects.json');
 async function checkCountryForm(){
   const country=page.locator('input[name=country]');
   assert.equal(await page.locator('#country-options option').count(),249);
   assert.equal(await page.locator('#country-options option[value=Finland]').count(),1);
   await country.fill('Finlnd');assert.equal(await country.evaluate(e=>e.validity.customError),true);
   await country.fill('finland');await country.press('Tab');assert.equal(await country.inputValue(),'Finland');
   assert.equal(await country.evaluate(e=>e.checkValidity()),true);
   await country.fill('India');await country.press('Tab');assert.equal(await country.inputValue(),'India');
 }
 await page.goto(base+'join.html');await checkCountryForm();assert.equal(await page.locator('input[name=video_seconds]').getAttribute('min'),'120');
 assert.equal(await page.locator('input[name=terms]').getAttribute('required'),'');
 assert.equal(await page.locator('form[name=project-submission]').getAttribute('data-netlify'),'true');
 await page.goto(base+'partner-apply.html');await checkCountryForm();assert.equal(await page.locator('form[name=partner-application]').count(),1);
 await page.goto(base+'partners.html');await page.getByText('No verified partner institutions are listed yet.').waitFor();
 await page.goto(base+'account.html');await page.getByText('Community accounts are not connected yet.',{exact:false}).waitFor();
 await page.goto(base+'admin.html');await page.getByText('Administrator account required.').waitFor();
 await page.goto(base);await page.locator('.project-card').first().waitFor();assert.equal(await page.locator('#project-count').textContent(),'0');
 await page.setViewportSize({width:390,height:844});await page.goto(base+'projects.html');await page.locator('.project-card').first().waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.locator('.menu-toggle').click();assert(await page.getByRole('navigation').getByText('Partners',{exact:true}).isVisible());
 await page.goto('http://127.0.0.1:8766/citation.html');await page.getByRole('heading',{name:'Citation & Licenses'}).waitFor();
 assert.deepEqual(errors,[]);await browser.close();console.log('PASS: directory, filters, URL state, citation, forms, partner directory, account/admin fallback, mobile navigation, template citation page.');})().catch(e=>{console.error(e);process.exit(1)});
