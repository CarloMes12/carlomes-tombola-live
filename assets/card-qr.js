export function cardQr(seed, total, number){
  return [seed, total, String(number).padStart(3,'0')].join('-');
}

export function parseCardQr(text){
  const value=text.trim().replace(/'/g,'-');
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

export function parseLotQr(text){
  const cover=/^CMT1[:ç](\d{1,10})[:ç](\d{3,5})$/i.exec(text.trim());
  if(cover){
    const seed=Number(cover[1]), total=Number(cover[2]);
    return seed<=4294967295 && total>=100 && total<=10000 ? {seed,total} : null;
  }
  const card=parseCardQr(text);
  if(!card||card.total===null)return null;
  return {seed:parseInt(card.id.slice(0,8),16),total:card.total};
}
