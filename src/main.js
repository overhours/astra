if(document.getElementById('track').getContext('webgl2',{alpha:false,powerPreference:'high-performance'})){
 import('./game.js')
}else{
 document.querySelector('main').innerHTML='<section style="margin:15vh auto;width:min(85vw,470px)"><h1>ASTRA</h1><p>WebGL 2 is unavailable. Turn on hardware acceleration in your browser or open this file in a WebGL 2 compatible desktop browser.</p></section>'
}
