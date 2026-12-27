/* Stand van "Wat kost mijn dak?" (richtprijzen.json), voor de sectie op de startpagina en het offertevenster:
   'voorbeeld' = Vercel-preview: alles zichtbaar, met banner, en er wordt niets verzonden (ook niet als de prijzen actief zijn);
   '1' = actief (door INGBELG bevestigde bedragen) of npm run dev;
   '0' = uit: enkel nog te zien via de voorbeeldlink /?voorbeeld=prijs. */
import prijzen from '../data/richtprijzen.json';

export const prijsStand: 'voorbeeld' | '1' | '0' =
  (globalThis as any).process?.env?.VERCEL_ENV === 'preview' ? 'voorbeeld' : prijzen.actief || import.meta.env.DEV ? '1' : '0';
