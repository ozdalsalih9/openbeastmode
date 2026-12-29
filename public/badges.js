// Completed trials are the source of truth for guests, imports and synced accounts.
const beastBadges = (() => {
  const codes = ["titan","core","zero","push"];
  const words = JSON.parse(document.getElementById("beastCopy").textContent);
  function standings(records) {
    return codes.map(code=>{
      const {score,goal,percent,done} = beastEngine.progress(records,code);
      return {code,score,goal,percent,done};
    });
  }
  const title = code => beastEngine.routes[code].name;
  const label = row => title(row.code)+" · "+(row.done?words.earned:row.percent+"%");
  const medal = row => '<span aria-hidden="true" class="bdMedal bd-'+row.code+(row.done?' bdLit':'')+'"></span>';
  const share = code => '<button type="button" class="bdStory" data-story="'+code+'" aria-haspopup="dialog">'+
    progressTools.art.share+words.shareStory+'</button>';
  function ribbon(records) {
    const rows=standings(records), unlocked=rows.filter(r=>r.done).length;
    return '<div class="bdHeading"><strong>'+words.badges+'</strong><bdi>'+unlocked+' / 4</bdi></div>'+
      '<div class="bdGrid">'+rows.map(row=>
        '<button type="button" aria-haspopup="dialog" aria-label="'+label(row)+'" '+
        (row.score?'data-story="'+row.code+'"':'data-open="'+row.code+'"')+'>'+
        medal(row)+'<bdi>'+title(row.code).replace("Push-ups","Push‑ups")+'</bdi><span>'+(row.done?'100%':row.percent+'%')+'</span></button>'
      ).join("")+'</div>'+(rows.some(r=>r.score)?share("all"):"");
  }
  function reward(code,p,celebrate=false) {
    const row={code,done:p.done};
    return '<div class="bdPrize'+(p.done?' bdWon':'')+(celebrate?' bdCelebrate':'')+'">'+
      medal(row)+'<strong>'+(p.done?words.earned:words.unlock)+'</strong></div>'+
      (p.score?share(code):"");
  }
  function preview(code) {
    const rows=standings(window.obmCollection.trials()).filter(r=>code==="all"||r.code===code);
    if(!rows.some(r=>r.score))return;
    return progressTools.poster({
      description: words.instagram,
      name: "Beast-Challenges-"+code,
      label: rows.map(label).join(" · "),
      render: ()=>draw(rows),
    });
  }
  async function draw(rows) {
    const single=rows.length===1;
    const load = async name=>{
      const img = new Image();
      img.src="/"+name+".webp";
      await img.decode();
      return img;
    };
    const [bg,sheet] = await Promise.all([
      load("inferno"),load("badges"),
      document.fonts?.load("100px Anton","BEAST 0123456789%"),
      document.fonts?.load("800 50px Inter", words.badges+words.earned+" OPEN BEAST MODE"),
    ]);
    const canvas=document.createElement("canvas");
    canvas.width=1080;
    canvas.height=1920;
    const c=canvas.getContext("2d",{alpha:false});
    c.drawImage(bg,0,0,1080,1920);
    const paper="#fff7e6",orange="#ff863f";
    function flame(y,h){
      const g=c.createLinearGradient(0,y-h*.48,0,y+h*.48);
      g.addColorStop(0,"#fff4b9");g.addColorStop(.45,"#ffad31");g.addColorStop(1,"#ff3914");
      return g;
    }
    function text(value,x,y,size,max,color=paper,display=false) {
      c.save();
      c.textAlign="center";
      c.textBaseline="middle";
      c.direction=/[\u0600-\u06ff]/.test(value)?"rtl":"ltr";
      c.font=display?size+"px Anton, Impact, sans-serif":"800 "+size+"px Inter, sans-serif";
      c.shadowColor="#000";c.shadowBlur=15;c.shadowOffsetY=5;
      c.fillStyle=color;
      if(display)c.transform(1,0,-.1,1,.1*y,0);
      c.fillText(value,x,y,max);
      c.restore();
    }
    function badge(row,x,y,size) {
      const index=codes.indexOf(row.code), half=sheet.naturalWidth/2;
      c.save();
      c.globalCompositeOperation="screen";
      if(!row.done){c.filter="grayscale(1)";c.globalAlpha=.5;}
      c.drawImage(sheet,(index%2)*half,Math.floor(index/2)*half,half,half,x-size/2,y-size/2,size,size);
      c.restore();
    }
    function rail(x,y,width,fraction){
      c.save();
      c.translate(x-width/2,y);
      c.transform(1,0,-.28,1,0,0);
      c.fillStyle="#41312c";
      c.fillRect(0,0,width,22);
      const g=c.createLinearGradient(0,0,width,0);
      g.addColorStop(0,"#ff3119");g.addColorStop(1,"#ffcc59");
      c.fillStyle=g;
      c.fillRect(0,0,width*fraction,22);
      c.fillStyle="#180f0a";
      for(let j=1;j<20;j++)c.fillRect(width*j/20,0,5,22);
      c.restore();
    }
    const upper=s=>s.toLocaleUpperCase(locale);
    text("OPEN BEAST MODE",540,277,54,610,paper,true);
    if(single) {
      const row=rows[0];
      if(row.done) {
        badge(row,540,680,630);
        text(upper(words.done),540,1070,49,790,orange);
      } else {
        text("BEAST CHALLENGES",540,436,64,735,orange,true);
        text(row.percent+"%",540,766,365,820,flame(766,365),true);
        text(upper(t("Progress")),540,1060,49,720,orange);
      }
      text(title(row.code).toUpperCase(),540,1210,126,895,paper,true);
      rail(540,1330,774,row.percent/100);
      text(row.score+" / "+row.goal,540,1430,72,710,paper,true);
      text(upper(t(row.code==="push"?"Clean reps":"Workouts")),540,1512,38,705);
    } else {
      text("BEAST CHALLENGES",540,415,104,850,flame(415,104),true);
      rows.forEach((row,i)=>{
        const x=i%2?747:333, y=i<2?708:1170;
        badge(row,x,y,300);
        text(title(row.code).toUpperCase(),x,y+188,45,374,paper,true);
        text((row.done?"✓ ":"")+row.percent+"%",x,y+247,43,370,row.done?"#ffd174":paper);
      });
      text(upper(words.badges)+"   "+rows.filter(r=>r.done).length+" / 4",540,1532,49,815,orange);
    }
    text("openbeastmode.com",540,1640,41,670);
    return canvas;
  }
  return {standings,ribbon,reward,preview};
})();
