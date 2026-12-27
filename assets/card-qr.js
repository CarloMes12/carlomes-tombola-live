export function cardQr(seed, total, number){
  return [seed, total, String(number).padStart(3,'0')].join('-');
}

export function parseCardQr(text){
  const value=text.trim();
  if(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)){
    return {id:value.toLowerCase(),total:null};
  }
  const parts=/^(\d{1,10})-(\d{3,5})-(\d{3,5})$/.exec(value);
  if(!parts)return null;
  const [seed,total,number]=parts.slice(1).map(Number);
  if(seed>4294967295||total<100||total>10000||number<1||number>total)return null;
  const prefix=seed.toString(16).padStart(8,'0');
  return {id:prefix+'-0000-4000-8000-'+number.toString(16).padStart(12,'0'),total};
}
