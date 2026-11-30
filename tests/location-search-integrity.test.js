const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const root='public/national-tools/rivers/';
const parent=fs.readFileSync(root+'index.html','utf8');
test('eight location pages have their own application identity and visible matching FAQs',()=>{
 const slugs=['mississippi-river-st-louis','ohio-river-cincinnati','missouri-river-omaha','colorado-river-grand-canyon','potomac-river-washington-dc','columbia-river-portland','rio-grande-albuquerque','yellowstone-river-billings'];
 for(const slug of slugs){const h=fs.readFileSync(root+slug+'/index.html','utf8');const url='https://chrisizworski.com/national-tools/rivers/'+slug+'/';const graphs=[...h.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap(m=>JSON.parse(m[1])['@graph']);const app=graphs.find(x=>x['@type']==='SoftwareApplication');assert.equal(app.url,url);assert.equal(app['@id'],url+'#page');assert.ok(graphs.some(x=>x['@id']==='https://chrisizworski.com/#person'));assert.ok(h.includes('href="'+url+'"'));assert.match(h,/city preset is not a gauge selection/);const faq=graphs.find(x=>x['@type']==='FAQPage');for(const item of faq.mainEntity){const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));assert.ok(h.includes('<summary>'+esc(item.name)+'</summary>'));assert.ok(h.includes('<p>'+esc(item.acceptedAnswer.text)+'</p>'));}}
 assert.ok(parent.includes('https://chrisizworski.com/national-tools/rivers/#page'));
});
