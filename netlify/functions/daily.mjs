import { daily } from '../../deploy/forecast.mjs';
export default async ()=>{ await daily(); };
// Netlify schedules use UTC. 02:00 UTC is 07:00 in Pakistan.
export const config={schedule:'0 2 * * *'};
