function stream(q,r,revision){
 r.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'});r.flushHeaders();
 let last, ticks=0, timer;const close=()=>clearInterval(timer);r.on('close',close);
 function tick(){if(!q.sessionValid()||++ticks>120){close();r.end();return;}const v=revision();if(v!==last){last=v;if(!r.write(`data: ${JSON.stringify({revision:v})}\n\n`)){close();r.end();}}else if(ticks%15===0&&!r.write(': heartbeat\n\n')){close();r.end();}}
 timer=setInterval(tick,1000);tick();
}module.exports={stream};
