const sharp=require("sharp");
const fs=require("node:fs");
const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1024" height="1024">
<rect width="100" height="100" rx="23" fill="#ef2619"/>
<path fill="white" d="M12 72Q20 36 42 16L38 28L48 19Q33 38 30 48L33 47Z
M27 88Q37 44 67 11L61 26L71 17Q53 42 49 53L53 50Z
M53 84Q62 47 88 25L83 37L91 31Q78 47 75 55L78 53Z"/>
</svg>`);
(async()=>{
for(const size of [192,512])await sharp(svg).resize(size).png().toFile('public/obm-'+size+'.png');
await sharp(svg).resize(192).webp({lossless:true}).toFile('public/brand.webp');
const png=await sharp(svg).resize(64).png().toBuffer();
const hdr=Buffer.from('00000100010040400000010020000000000016000000','hex');
hdr.writeUInt32LE(png.length,14);
fs.writeFileSync('public/favicon.ico',Buffer.concat([hdr,png]));
})();
