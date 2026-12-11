// Luminous orbital strands are calculated locally, with no external artwork.
export function drawOrb(canvas){
  if(!canvas)return;
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  const w=540,h=320;canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2);
  let seed=873;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<155;i++){
    const x=random()*w,y=random()*h,a=random()*.48;
    ctx.fillStyle='rgba(185,202,255,'+a+')';ctx.beginPath();ctx.arc(x,y,random()*1.1+.2,0,Math.PI*2);ctx.fill();
  }
  ctx.translate(300,164);ctx.rotate(-.27);
  const glow=ctx.createRadialGradient(0,0,12,0,0,155);glow.addColorStop(0,'rgba(39,44,142,.3)');glow.addColorStop(.63,'rgba(105,65,215,.18)');glow.addColorStop(1,'rgba(94,57,214,0)');ctx.fillStyle=glow;ctx.fillRect(-168,-168,336,336);
  for(let j=0;j<82;j++){
    const u=j/81, phi=(u-.5)*Math.PI*1.03;
    const g=ctx.createLinearGradient(-115,60,106,-50);
    g.addColorStop(0,'rgba(99,123,255,.82)');g.addColorStop(.34,'rgba(123,115,252,.30)');g.addColorStop(.68,'rgba(177,134,255,.68)');g.addColorStop(1,'rgba(224,175,255,.96)');
    ctx.strokeStyle=g;ctx.lineWidth=.8;ctx.beginPath();
    for(let k=0;k<=275;k++){
      const t=k/275*2*Math.PI;
      const r=109+11*Math.sin(3*t+phi*2.7)+5*Math.cos(t*5-phi*3);
      const x=r*Math.cos(phi)*Math.cos(t),y=r*Math.sin(phi),z=r*Math.cos(phi)*Math.sin(t);
      const px=x+.10*z, py=y*.86+z*.44+11*Math.sin(t*2+phi*3)*Math.cos(phi);
      if(k===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.stroke();
  }
  for(const [rx,ry,angle] of [[169,55,-.03],[177,65,-.08],[149,137,.7]]){
    ctx.strokeStyle='rgba(165,153,243,.22)';ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(0,1,rx,ry,angle,0,Math.PI*2);ctx.stroke();
  }
  for(const [x,y] of [[-155,-20],[131,54],[90,-98]]){
    ctx.fillStyle='#cec2ff';ctx.shadowColor='#9b81ff';ctx.shadowBlur=9;ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();
  }
}

