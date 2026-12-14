import {session} from './session.js';
export function resourceURL(value){
  let url;try{url=new URL(value)}catch{throw new Error('Enter a valid HTTPS resource URL')}
  const host=url.hostname.toLowerCase().replace(/\.$/,'');
  if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443'||!host.includes('.')||host.includes(':')||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||/^(?:0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host))throw new Error('Use a public HTTPS URL without credentials or custom ports');
  return url.href;
}
export async function openResource(value,options={}){
  const url=resourceURL(value),platform=options.platform??globalThis.Capacitor;
  const token=options.expectedToken??session?.getToken?.();
  const current=options.getToken??(()=>session?.getToken?.());
  if(!token||current()!==token)throw new Error('Session changed before opening resource');
  if(platform?.isNativePlatform?.()){
    const browser=platform.Plugins?.Browser;
    if(!browser?.open)throw new Error('Native browser unavailable. Update the app.');
    return browser.open({url});
  }
  const doc=options.document??document,link=doc.createElement('a');
  link.href=url;link.target='_blank';link.rel='noopener noreferrer';doc.body.appendChild(link);
  try{link.click()}finally{link.remove()}
  return {opened:true};
}
