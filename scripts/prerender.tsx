import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import sharp from 'sharp';
import {renderToString} from 'react-dom/server';
import App from '../src/App';
import {SITE,images,pages,notFound,faqs} from '../src/site-data';
import {blogPosts,findBlogPost} from '../src/blog-data';
await fs.mkdir('dist/images/blog',{recursive:true});
for(const post of blogPosts){
 const pngPath='content/blog-images/'+post.asset+'.png';
 const source=await fs.access(pngPath).then(()=>pngPath).catch(async()=>Buffer.from(await fs.readFile('content/blog-images/'+post.asset+'.b64','utf8'),'base64'));
 await sharp(source).resize(post.imageWidth,post.imageHeight,{fit:'cover',position:'centre'}).webp({quality:80}).toFile('dist'+post.image);
}
const template=await fs.readFile('dist/index.html','utf8');
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for(const route of [...Object.keys(pages),'/404']){
 const meta=pages[route]||notFound;
 const url=SITE+(route==='/'?'/':route);
 const post=findBlogPost(route);
 const socialImage=post?SITE+post.image:SITE+'/og-agro-arkafla.png';
 const socialAlt=post?post.alt:'Agro Arkafla: agricultura, pecuária e silvicultura em Castro, Paraná';
 const graph:any[]=[
 {'@type':'Organization','@id':SITE+'/#organization',name:'Agro Arkafla',url:SITE+'/',logo:SITE+images.logo,description:'Agropecuária com atividades de agricultura, pecuária leiteira e silvicultura em Castro, Paraná.',address:{'@type':'PostalAddress',streetAddress:'Rua do Rosário, 130 - Centro',addressLocality:'Castro',addressRegion:'PR',postalCode:'84165-130',addressCountry:'BR'},contactPoint:{'@type':'ContactPoint',telephone:'+55-42-99958-6858',contactType:'atendimento',availableLanguage:'pt-BR'},sameAs:['https://www.instagram.com/agroarkafla/']},
 {'@type':'WebSite','@id':SITE+'/#website',name:'Agro Arkafla',url:SITE+'/',inLanguage:'pt-BR',publisher:{'@id':SITE+'/#organization'}},
 {'@type':'WebPage','@id':url+'#webpage',url,name:meta.title,description:meta.description,inLanguage:'pt-BR',isPartOf:{'@id':SITE+'/#website'},about:{'@id':SITE+'/#organization'}}
 ];
 if(route!=='/')graph.push({'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Início',item:SITE+'/'},{'@type':'ListItem',position:2,name:meta.title.split('|')[0].trim(),item:url}]});
 if(post)graph.push({'@type':'BlogPosting','@id':url+'#article',url,headline:post.title,description:post.summary,image:socialImage,inLanguage:'pt-BR',datePublished:'2026-11-19',author:{'@id':SITE+'/#organization'},publisher:{'@id':SITE+'/#organization'},mainEntityOfPage:{'@id':url+'#webpage'}});
 if(post)graph.push({'@type':'FAQPage',mainEntity:post.faqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))});
 if(route==='/')graph.push({'@type':'FAQPage',mainEntity:faqs.map(f=>({'@type':'Question',name:f.q,acceptedAnswer:{'@type':'Answer',text:f.a}}))});
 const head='<title>'+esc(meta.title)+'</title>\n'+
 '<meta name="description" content="'+esc(meta.description)+'"/>\n'+
 '<meta name="robots" content="'+(meta.noindex?'noindex, follow':'index, follow, max-image-preview:large')+'"/>\n'+
 '<link rel="canonical" href="'+url+'"/>\n'+
 Object.entries({'og:type':post?'article':'website','og:site_name':'Agro Arkafla','og:locale':'pt_BR','og:title':meta.title,'og:description':meta.description,'og:url':url,'og:image':socialImage,'og:image:width':String(post?.imageWidth??1200),'og:image:height':String(post?.imageHeight??630),'og:image:alt':socialAlt}).map(([k,v])=>'<meta property="'+k+'" content="'+esc(v)+'"/>').join('\n')+'\n'+
 Object.entries({'twitter:card':'summary_large_image','twitter:title':meta.title,'twitter:description':meta.description,'twitter:image':socialImage,'twitter:image:alt':socialAlt}).map(([k,v])=>'<meta name="'+k+'" content="'+esc(v)+'"/>').join('\n')+
 '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c')+'</script>';
 const outfile=route==='/'?'dist/index.html':'dist'+route+'.html';
 await fs.mkdir(path.dirname(outfile),{recursive:true});
 await fs.writeFile(outfile,template.replace('<!--app-head-->',head).replace('<!--app-html-->',renderToString(<App path={route}/>)));
}
const routes=Object.keys(pages);
await fs.writeFile('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(r=>'<url><loc>'+SITE+(r==='/'?'/':r)+'</loc><lastmod>'+new Date().toISOString().slice(0,10)+'</lastmod></url>').join('')+'</urlset>');
await fs.writeFile('dist/robots.txt','User-agent: *\nAllow: /\nSitemap: '+SITE+'/sitemap.xml\n');
console.log('Prerendered '+(routes.length+1)+' HTML pages with unique metadata and structured data.');
