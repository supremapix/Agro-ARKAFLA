import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';import {load} from 'cheerio';import sharp from 'sharp';
const walk=async d=>(await Promise.all((await fs.readdir(d,{withFileTypes:true})).map(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]))).flat();
const css=await fs.readFile('src/index.css','utf8');const logoRule=css.match(/\.suprema-credit img\{([^}]+)\}/)?.[1];assert.ok(logoRule,'Suprema logo style exists');assert.ok(!/filter\s*:/.test(logoRule),'Suprema logo must retain original colors');
const files=(await walk('dist')).filter(f=>f.endsWith('.html'));const titles=new Set();const canonicals=new Set();let links=0;let schemas=0;
for(const f of files){const html=await fs.readFile(f,'utf8');const $=load(html);assert.equal($('h1').length,1,f+' h1');assert.equal($('title').length,1);assert.equal($('link[rel=canonical]').length,1);assert.equal($('meta[name=description]').length,1);assert.ok($('main').text().length>200);assert.ok(!titles.has($('title').text()),'duplicate title '+f);titles.add($('title').text());const can=$('link[rel=canonical]').attr('href');assert.ok(can.startsWith('https://www.agroarkafla.com/'));assert.ok(!canonicals.has(can));canonicals.add(can);assert.ok(!html.includes('AgricultureService'));assert.ok(!html.includes('10.000kg'));assert.ok(!html.includes('88.000'));assert.ok(!html.includes('2.200'));assert.ok(!html.includes('GEMINI_API_KEY'));assert.ok(!$('iframe').length,'external iframe loads before consent');assert.equal($('img:not([alt])').length,0);
 assert.equal($('.suprema-credit img').attr('src'),'https://img.supremamidia.com/suprema-img.png',f+' official Suprema logo');
 $('script[type="application/ld+json"]').each((i,e)=>{JSON.parse($(e).text());schemas++;});
 for(const e of $('a[href],img[src],link[rel=icon],link[rel=apple-touch-icon],link[rel=manifest]').toArray()){const v=$(e).attr('href')||$(e).attr('src');if(!v||!v.startsWith('/')||v.startsWith('//'))continue;const [pathname,hash]=v.split('#');let target=pathname==='/'?'dist/index.html':'dist'+pathname;if(!path.extname(target))target+='.html';await fs.access(target);if(hash&&target.endsWith('.html')){const t=load(await fs.readFile(target,'utf8'));assert.ok(t('[id]').toArray().some(n=>t(n).attr('id')===hash),f+' missing '+v);}links++;}
 for(const e of $('input:not([type=hidden]),select,textarea').toArray()){const id=$(e).attr('id');assert.ok(id&&$('label').toArray().some(l=>$(l).attr('for')===id),f+' unlabeled form');}
}
const og=await sharp('dist/og-agro-arkafla.png').metadata();assert.equal(og.width,1200);assert.equal(og.height,630);
const blogIndex=load(await fs.readFile('dist/blog.html','utf8'));
assert.ok(blogIndex('.blog-index article').length>=3,'blog articles present');
for(const card of blogIndex('.blog-index article a').toArray()){
 const articlePath=blogIndex(card).attr('href');const article=load(await fs.readFile('dist'+articlePath+'.html','utf8'));
 assert.equal(article('link[rel=canonical]').attr('href'),'https://www.agroarkafla.com'+articlePath);
 assert.match(article('.blog-cover figcaption').text(),/Imagem ilustrativa gerada por IA/);
 const pic=article('.blog-cover img').attr('src');assert.ok(pic?.startsWith('/images/blog/'));
 const info=await sharp('dist'+pic).metadata();assert.equal(info.format,'webp');assert.equal(info.width,1200);assert.equal(info.height,675);assert.ok((await fs.stat('dist'+pic)).size<250000,'blog cover size budget');
 assert.ok(article('script[type="application/ld+json"]').toArray().some(e=>JSON.parse(article(e).text())['@graph'].some(node=>node['@type']==='BlogPosting')));
}
const manifest=JSON.parse(await fs.readFile('dist/site.webmanifest','utf8'));assert.equal(manifest.name,'Agro Arkafla');for(const i of manifest.icons){const m=await sharp('dist'+i.src).metadata();assert.equal(i.sizes,m.width+'x'+m.height);}
assert.match(await fs.readFile('dist/404.html','utf8'),/noindex/);
const sitemap=await fs.readFile('dist/sitemap.xml','utf8');assert.equal((sitemap.match(/<loc>/g)||[]).length,files.length-1);assert.ok(!sitemap.includes('/404'));
console.log(JSON.stringify({status:'PASS',htmlPages:files.length,uniqueTitles:titles.size,uniqueCanonicals:canonicals.size,localLinksAndAssets:links,validSchemaBlocks:schemas,og:'1200x630',manifest:'valid',unknownRoute:'404 template noindex'},null,2));
