// Derived only from the approved transparent frozen hero. Build/dev never depend on a remote image service.
import sharp from 'sharp';
import { readFile, writeFile, rename } from 'node:fs/promises';
export async function generateHeroDerivatives(dir) {
  const original = await readFile(new URL('cut-blush.webp',dir));
  const meta = await sharp(original).metadata();
  if(meta.width!==574||meta.height!==900||!meta.hasAlpha)throw new Error('Unexpected frozen hero dimensions or transparency');
  for(const width of [256,448]){
    const bytes=await sharp(original).resize({width,withoutEnlargement:true}).webp({quality:86,alphaQuality:100,effort:5}).toBuffer();
    if(bytes.length>=original.length)throw new Error('Hero derivative is not smaller than original');
    const target=new URL('cut-blush-'+width+'.webp',dir);
    const current=await readFile(target).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
    if(current?.equals(bytes))continue;
    const temp=new URL('cut-blush-'+width+'.'+process.pid+'.tmp',dir);
    await writeFile(temp,bytes);await rename(temp,target);
  }
}
