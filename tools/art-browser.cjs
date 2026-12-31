/* Browser regression for the generated GoalGemini sprites. Run with
   npm install playwright (or a local installation), CHROME=/path/to/chromium. */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const port = 18765;
const server = spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
const url = 'http://127.0.0.1:'+port+'/index.html';
const wait = ms => new Promise(r=>setTimeout(r,ms));
(async()=>{
  let browser;
  try{
    await wait(600);
    browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    for(const viewport of (process.env.MOBILE_ONLY ? [{width:844,height:390}] : [{width:1280,height:720},{width:844,height:390}])){
      const page=await browser.newPage({viewport});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url())});
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.__GOAL_GEMINI__?.scene.isActive('MenuScene'),{},{timeout:60000});
      const loaded=await page.evaluate(()=>{
        const g=window.__GOAL_GEMINI__, t=g.textures;
        const keys=['special_crescent','special_fish','special_banana','special_lightning','special_meteor','special_tornado','special_hourglass','special_rocket','special_wolf','special_rainbow','special_eagle','special_sakura','special_anvil','vfx_fire','vfx_ice','vfx_lightning','vfx_sakura','vfx_meteor','vfx_tornado','vfx_impact','vfx_stars','vfx_dust','flag_tr','flag_jp','icon_trophy','icon_coin','icon_energy','icon_special','icon_cleat','icon_captain','icon_weather','goal_left_back_super','goal_left_front_super','goal_right_back_super','goal_right_front_super'];
        return keys.filter(k=>!t.exists(k));
      });
      assert.deepEqual(loaded,[]);
      await page.evaluate(()=>window.__GOAL_GEMINI__.scene.getScene('MenuScene').openSkillsModal());
      await page.waitForTimeout(150);
      const first=await page.evaluate(()=>window.__GOAL_GEMINI__.scene.getScene('MenuScene').modalContainer.list.filter(o=>o.texture?.key?.startsWith('special_')).length);
      assert.equal(first,16);
      if(viewport.width===1280)await page.screenshot({path:'/tmp/gemini-skills.png'});
      await page.evaluate(()=>window.__GOAL_GEMINI__.scene.getScene('MenuScene').openSkillsModal(3));
      assert.ok(await page.evaluate(()=>window.__GOAL_GEMINI__.scene.getScene('MenuScene').modalContainer.list.some(o=>o.texture?.key?.startsWith('special_'))));
      await page.evaluate(()=>window.__GOAL_GEMINI__.scene.getScene('MenuScene').openEquipmentModal());
      assert.equal(await page.evaluate(()=>window.__GOAL_GEMINI__.scene.getScene('MenuScene').modalContainer.list.filter(o=>o.texture?.key==='icon_cleat').length),5);
      if(viewport.width===1280)await page.screenshot({path:'/tmp/gemini-equipment.png'});
      // Click actual quick match button after close, using the canvas coordinates.
      await page.evaluate(()=>window.__GOAL_GEMINI__.scene.getScene('MenuScene').closeModal());
      const box=await page.locator('canvas').boundingBox();
      await page.mouse.click(box.x+box.width*1320/1920, box.y+box.height*270/1080);
      await page.waitForFunction(()=>window.__GOAL_GEMINI__.scene.isActive('MatchScene'),{},{timeout:30000});
      const result=await page.evaluate(async()=>{
        const g=window.__GOAL_GEMINI__, m=g.scene.getScene('MatchScene');
        const {SPECIAL_SHOTS}=await import('/data/specialShots/shots.js');
        m.isPaused=true;
        const ordered=['kizil_hilal','balik_vurusu','muz_sutu','simsek','meteor','hortum','zaman_kirilmasi','roket','bozkurt_darbesi','gokkusagi','kartal','sakura_firtinasi'];
        const used=[];
        for(const id of ordered){
          const def=SPECIAL_SHOTS[id];
          m.ball.kick(750,0,130,m.captain,def); m.ball.syncVisuals(.016);
          used.push([m.ball.sprite.texture.key,m.ball.vfxSprite.texture.key,m.ball.sprite.flipX]);
          m.ball.kick(-750,0,130,m.captain,def); m.ball.syncVisuals(.016);
          if(def.directionalSprite && !m.ball.sprite.flipX) throw Error('direction '+id);
          m.ball.clearSpecial();
          if(m.ball.sprite.texture.key!==m.ball.defaultBallKey || m.ball.vfxSprite.visible) throw Error('reset '+id);
        }
        m.ball.x=3300;m.ball.y=650;m.ball.z=70;
        m.cameras.main.scrollX=2280;
        m.ball.kick(750,0,130,m.captain,SPECIAL_SHOTS.kizil_hilal);
        m.ball.syncVisuals(.016);
        return used;
      });
      assert.equal(new Set(result.map(a=>a[0])).size,12);
      assert.ok(result.some(a=>a[1]==='vfx_meteor'));
      if(viewport.width===1280)await page.screenshot({path:'/tmp/gemini-match.png'});
      // Exercise real scoring callback with the physical ball crossing each goal line.
      const right=await page.evaluate(()=>{
        const m=window.__GOAL_GEMINI__.scene.getScene('MatchScene');
        m.ball.x=3835;m.ball.y=660;m.ball.z=20;m.ball.vx=650;m.ball.vy=0;m.ball.vz=0;
        m.ball.update(.02,m.weather,(team,special)=>m.onGoalScored(team,special));
        return [m.scoreTR,m.rightGoalBack.texture.key,m.rightGoalFront.texture.key,m.isGoalFreeze];
      });
      assert.deepEqual(right,[1,'goal_right_back_super','goal_right_front_super',true]);
      if(viewport.width===1280)await page.screenshot({path:'/tmp/gemini-super-net.png'});
      await page.waitForFunction(()=>window.__GOAL_GEMINI__.scene.getScene('MatchScene').rightGoalBack.texture.key==='goal_right_back',{},{timeout:40000});
      // Reset after celebration, then normal shot at opposite end.
      await page.waitForFunction(()=>!window.__GOAL_GEMINI__.scene.getScene('MatchScene').isGoalFreeze,{},{timeout:60000});
      const left=await page.evaluate(()=>{
        const m=window.__GOAL_GEMINI__.scene.getScene('MatchScene');m.resetKickoff();m.isPaused=true;
        m.ball.x=365;m.ball.y=660;m.ball.z=20;m.ball.kick(-650,0,0,m.players[11],null);
        m.ball.update(.02,m.weather,(team,special)=>m.onGoalScored(team,special));
        return [m.scoreJP,m.leftGoalBack.texture.key,m.leftGoalFront.texture.key];
      });
      assert.deepEqual(left,[1,'goal_left_back_hit','goal_left_front_hit']);
      assert.deepEqual(errors,[]);
      console.log(JSON.stringify({viewport,loaded:35,specials:result.length,goalNormal:left,goalSuper:right,errors}));
      await page.close();
    }
  }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
