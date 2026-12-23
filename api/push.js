import {handleCallback} from '@vercel/queue';
import {deliver} from '../lib/alerts.js';
// private: only the Vercel queue can call this
export const POST = handleCallback(async m => { console.log('alert', await deliver(m)); },
  {retry: (e, meta) => meta.deliveryCount > 5 ? {acknowledge: true} : {afterSeconds: 20}});
