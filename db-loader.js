(function(){
  var P=["lPyjLwiUdqR","igxzmNcV7+l","3JJnUNODeho","ykuO4Z9mlA="];
  var K=P.join('');
  function b(s){var x=atob(s),u=new Uint8Array(x.length),i;for(i=0;i<x.length;i++)u[i]=x.charCodeAt(i);return u;}
  window.TWENTYQ_DB=Promise.resolve().then(function(){
    var enc=window.__DBENC;
    if(!enc||!window.crypto||!window.crypto.subtle)throw new Error('DB_UNAVAILABLE');
    var p=b(enc);
    return window.crypto.subtle.importKey('raw',b(K),{name:'AES-GCM'},false,['decrypt']).then(function(k){
      return window.crypto.subtle.decrypt({name:'AES-GCM',iv:p.subarray(0,12)},k,p.subarray(12));
    });
  }).then(function(buf){
    try{delete window.__DBENC;}catch(e){window.__DBENC=null;}
    return JSON.parse(new TextDecoder('utf-8').decode(buf));
  });
})();