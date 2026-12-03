"use strict";

const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const ui = Object.fromEntries(["score","best","lives","levelBadge","startScreen","gameOverScreen","pauseScreen","finalScore","recordMessage","statusText","fps"].map(id => [id, document.getElementById(id)]));
const TAU = Math.PI * 2;
const keys = new Set();
const mouse = { x: 0, y: 0 };
const images = {};
let width = innerWidth, height = innerHeight, dpr = 1;
let state = "menu", lastTime = 0, elapsed = 0, spawnClock = 0, shotClock = 0, fpsClock = 0, fpsFrames = 0;
const bestScoreKey = "spaceShooterBest";
// Keep scores saved by earlier versions of the game.
const previousBest = localStorage.getItem(["nebula", "StrikeBest"].join(""));
let score = 0, lives = 3, wave = 1, best = Number(localStorage.getItem(bestScoreKey) ?? previousBest ?? 0);
let bullets = [], asteroids = [], particles = [], stars = [];
let drawAsteroids3D = null;

const player = { x:0, y:0, vx:0, vy:0, angle:0, radius:24, invincible:0 };

function loadImage(name, src) { const img = new Image(); img.src = src; images[name] = img; }
loadImage("space", "assets/space-background.png");
loadImage("ship", "assets/spaceship.png");
loadImage("asteroid", "assets/asteroid.png");

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2); width = innerWidth; height = innerHeight;
  canvas.width = width * dpr; canvas.height = height * dpr; canvas.style.width = width + "px"; canvas.style.height = height + "px";
  ctx.setTransform(dpr,0,0,dpr,0,0);
  if (!player.x) { player.x = width / 2; player.y = height / 2; }
  createStars();
}
function createStars() { stars = Array.from({length:Math.max(80, Math.floor(width * height / 9000))}, () => ({x:Math.random()*width,y:Math.random()*height,size:Math.random()*1.8+.3,speed:Math.random()*18+6,alpha:Math.random()*.65+.2})); }
function resetGame() {
  score=0; lives=3; wave=1; elapsed=0; spawnClock=0; shotClock=0; bullets=[]; asteroids=[]; particles=[];
  Object.assign(player,{x:width/2,y:height/2,vx:0,vy:0,angle:0,invincible:1.5});
  updateHud();
}
function startGame() { resetGame(); state="playing"; hideScreens(); ui.statusText.textContent="교전 중"; lastTime=performance.now(); }
function endGame() {
  state="gameover"; const isRecord=score>best; if(isRecord){best=score;localStorage.setItem(bestScoreKey,best);}
  ui.finalScore.textContent=score.toLocaleString("ko-KR"); ui.recordMessage.textContent=isRecord?"새로운 최고 기록입니다!":"다시 출격해 기록을 갱신하세요."; updateHud(); ui.gameOverScreen.classList.add("active"); ui.statusText.textContent="임무 실패";
}
function hideScreens(){ document.querySelectorAll(".screen").forEach(el=>el.classList.remove("active")); }
function togglePause(){ if(state==="playing"){state="paused";ui.pauseScreen.classList.add("active");ui.statusText.textContent="일시정지";} else if(state==="paused"){state="playing";ui.pauseScreen.classList.remove("active");ui.statusText.textContent="교전 중";lastTime=performance.now();} }
function updateHud(){ ui.score.textContent=String(score).padStart(6,"0");ui.best.textContent=String(best).padStart(6,"0");ui.lives.textContent=Array.from({length:lives},()=>"◆").join(" ")||"—";ui.lives.setAttribute("aria-label",`남은 생명 ${lives}개`);ui.levelBadge.textContent=`WAVE ${String(wave).padStart(2,"0")}`; }

function shoot(){ if(shotClock>0)return; const speed=640; bullets.push({x:player.x+Math.cos(player.angle)*34,y:player.y+Math.sin(player.angle)*34,vx:Math.cos(player.angle)*speed,vy:Math.sin(player.angle)*speed,life:1.25,radius:4}); shotClock=.13; }
function spawnAsteroid(){
  const edge=Math.floor(Math.random()*4), pad=70; let x,y;
  if(edge===0){x=Math.random()*width;y=-pad;}else if(edge===1){x=width+pad;y=Math.random()*height;}else if(edge===2){x=Math.random()*width;y=height+pad;}else{x=-pad;y=Math.random()*height;}
  const size=Math.random()*27+24, targetX=width*.2+Math.random()*width*.6, targetY=height*.2+Math.random()*height*.6, angle=Math.atan2(targetY-y,targetX-x), speed=65+Math.random()*55+wave*6;
  asteroids.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,radius:size,angle:Math.random()*TAU,spin:(Math.random()-.5)*1.8,scale:.84+Math.random()*.32});
}
function explode(x,y,color="#a755ff",amount=24){ for(let i=0;i<amount;i++){const a=Math.random()*TAU,s=Math.random()*210+45;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:Math.random()*.55+.35,maxLife:1,size:Math.random()*4+1,color});} }
function circleHit(a,b){const dx=a.x-b.x,dy=a.y-b.y,r=a.radius+b.radius;return dx*dx+dy*dy<r*r;}

function update(dt){
  stars.forEach(s=>{s.y+=s.speed*dt;if(s.y>height){s.y=0;s.x=Math.random()*width;}});
  if(state!=="playing")return;
  elapsed+=dt; wave=1+Math.floor(elapsed/22); spawnClock-=dt; shotClock-=dt; player.invincible-=dt;
  let dx=(keys.has("KeyD")||keys.has("ArrowRight")?1:0)-(keys.has("KeyA")||keys.has("ArrowLeft")?1:0), dy=(keys.has("KeyS")||keys.has("ArrowDown")?1:0)-(keys.has("KeyW")||keys.has("ArrowUp")?1:0);
  if(dx||dy){const l=Math.hypot(dx,dy);dx/=l;dy/=l;} const accel=880, drag=Math.pow(.0018,dt);player.vx=(player.vx+dx*accel*dt)*drag;player.vy=(player.vy+dy*accel*dt)*drag;
  const max=340,l=Math.hypot(player.vx,player.vy);if(l>max){player.vx=player.vx/l*max;player.vy=player.vy/l*max;}player.x=Math.max(32,Math.min(width-32,player.x+player.vx*dt));player.y=Math.max(95,Math.min(height-32,player.y+player.vy*dt));player.angle=Math.atan2(mouse.y-player.y,mouse.x-player.x);
  if(keys.has("Space"))shoot();
  if(spawnClock<=0){spawnAsteroid();spawnClock=Math.max(.35,1.08-wave*.065)*(Math.random()*.45+.78);}
  bullets.forEach(b=>{b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;}); bullets=bullets.filter(b=>b.life>0&&b.x>-20&&b.x<width+20&&b.y>-20&&b.y<height+20);
  asteroids.forEach(a=>{a.x+=a.vx*dt;a.y+=a.vy*dt;a.angle+=a.spin*dt;});asteroids=asteroids.filter(a=>a.x>-160&&a.x<width+160&&a.y>-160&&a.y<height+160);
  particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.975;p.vy*=.975;p.life-=dt;});particles=particles.filter(p=>p.life>0);
  for(let i=asteroids.length-1;i>=0;i--){const a=asteroids[i];let destroyed=false;for(let j=bullets.length-1;j>=0;j--){if(circleHit(a,bullets[j])){bullets.splice(j,1);asteroids.splice(i,1);score+=Math.round(120-a.radius);explode(a.x,a.y);destroyed=true;break;}}if(!destroyed&&player.invincible<=0&&circleHit({x:player.x,y:player.y,radius:player.radius},a)){asteroids.splice(i,1);lives--;player.invincible=2;explode(player.x,player.y,"#43f2ff",38);if(lives<=0){updateHud();endGame();break;}}}
  updateHud();
}

function drawBackground(){
  ctx.fillStyle="#050615";ctx.fillRect(0,0,width,height);
  if(images.space.complete&&images.space.naturalWidth){ctx.save();ctx.globalAlpha=.66;const ratio=Math.max(width/images.space.width,height/images.space.height);const w=images.space.width*ratio,h=images.space.height*ratio;ctx.drawImage(images.space,(width-w)/2,(height-h)/2,w,h);ctx.restore();}
  stars.forEach(s=>{ctx.globalAlpha=s.alpha;ctx.fillStyle=s.size>1.5?"#71f4ff":"#d8e7ff";ctx.beginPath();ctx.arc(s.x,s.y,s.size,0,TAU);ctx.fill();});ctx.globalAlpha=1;
  const g=ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,Math.max(width,height)*.7);g.addColorStop(0,"rgba(33,24,92,.03)");g.addColorStop(1,"rgba(0,0,8,.54)");ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
}
function drawShip(){
  if(state==="menu")return;ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);ctx.globalAlpha=player.invincible>0&&Math.floor(player.invincible*10)%2?0.28:1;
  ctx.shadowColor="#41eaff";ctx.shadowBlur=18;
  if(images.ship.complete&&images.ship.naturalWidth)ctx.drawImage(images.ship,-48,-36,96,72);else{ctx.fillStyle="#5cf5ff";ctx.beginPath();ctx.moveTo(34,0);ctx.lineTo(-25,-20);ctx.lineTo(-12,0);ctx.lineTo(-25,20);ctx.closePath();ctx.fill();}
  ctx.restore();
}
function drawAsteroids(){asteroids.forEach(a=>{ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.angle);ctx.shadowColor="#7c3fc3";ctx.shadowBlur=12;if(images.asteroid.complete&&images.asteroid.naturalWidth)ctx.drawImage(images.asteroid,-a.radius*1.35,-a.radius*1.35,a.radius*2.7,a.radius*2.7);else{ctx.fillStyle="#737085";ctx.beginPath();ctx.arc(0,0,a.radius,0,TAU);ctx.fill();}ctx.restore();});}
function drawEffects(){bullets.forEach(b=>{ctx.save();ctx.shadowColor="#43f2ff";ctx.shadowBlur=16;ctx.fillStyle="#dfffff";ctx.beginPath();ctx.arc(b.x,b.y,b.radius,0,TAU);ctx.fill();ctx.restore();});particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life/p.maxLife);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);});ctx.globalAlpha=1;}
function render() {
  drawBackground();
  drawEffects();
  if (asteroids.length && !drawAsteroids3D?.(asteroids, width, height, dpr, ctx)) {
    drawAsteroids();
  }
  drawShip();
}
function loop(now){const dt=Math.min((now-lastTime)/1000||0,.033);lastTime=now;update(dt);render();fpsClock+=dt;fpsFrames++;if(fpsClock>=.5){ui.fps.textContent=Math.round(fpsFrames/fpsClock);fpsClock=0;fpsFrames=0;}requestAnimationFrame(loop);}

addEventListener("resize",resize);
addEventListener("keydown",e=>{if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))e.preventDefault();keys.add(e.code);if(e.code==="KeyP"&&!e.repeat)togglePause();if(e.code==="Enter"&&(state==="menu"||state==="gameover"))startGame();});
addEventListener("keyup",e=>keys.delete(e.code));
canvas.addEventListener("mousemove",e=>{const r=canvas.getBoundingClientRect();mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top;});
canvas.addEventListener("mousedown",()=>{if(state==="playing")shoot();});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&state==="playing")togglePause();});
document.querySelector("#startButton").addEventListener("click",startGame);document.querySelector("#restartButton").addEventListener("click",startGame);
resize();mouse.x=width*.7;mouse.y=height/2;updateHud();requestAnimationFrame(loop);
