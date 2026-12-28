import { serve } from '../../deploy/forecast.mjs';
export default async (request,context)=>serve(request,context);
export const config={path:['/bulletin.json','/bulletin-status.json']};
