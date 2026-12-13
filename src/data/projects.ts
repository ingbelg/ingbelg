/* Realisaties: echte werven van INGBELG, voor de pagina /realisaties.
   Enkel wat op de foto's te zien is of wat de zaakvoerder bevestigt. Gemeente, oppervlakte en duur
   pas invullen als hij ze doorgeeft (velden zijn optioneel). Nieuwe werf = één object hieronder + foto's
   in public/assets/ (WebP via sharp). Voor/na alleen met twee foto's vanaf hetzelfde standpunt. */
import type { Img, WerfPhoto } from '../types/pages';

export interface Project {
  id: string;            // anker op de pagina, bv. "nieuwbouw-antraciet"
  tag: string;           // soort werk, bv. "Nieuwbouw · hellend dak"
  title: string;
  text: string;
  place?: string;        // gemeente (pas na bevestiging)
  facts?: string[];      // bv. "± 120 m²", "8 werkdagen" (pas na bevestiging)
  service: { href: string; label: string };
  ba?: { voor: Img; na: Img };
  photos?: WerfPhoto[];  // stap voor stap, in de volgorde van het werk
}

const werf = (nr: string, caption: string, alt: string): WerfPhoto => ({
  src: `/assets/werven/hellend-dak-${nr}.webp`,
  srcset: `/assets/werven/hellend-dak-${nr}-480.webp 480w, /assets/werven/hellend-dak-${nr}.webp 720w`,
  w: 720, h: 960, caption, alt,
});

export const PROJECTS: Project[] = [
  {
    id: 'nieuwbouw-antraciet',
    tag: 'Nieuwbouw · hellend dak',
    title: 'Nieuwbouw: van dakconstructie tot pannendak',
    text: 'Van open dakconstructie tot afgewerkt pannendak met antracietkleurige pannen en dakvensters.',
    service: { href: '/hellend-dak', label: 'Meer over hellende daken' },
    ba: {
      voor: { src: '/assets/voor_antrociet.webp', w: 1024, h: 768, alt: 'Luchtfoto van een rij nieuwbouwwoningen met een open dakconstructie, vóór de dakwerken' },
      na: { src: '/assets/na_antrociet.webp', w: 1024, h: 576, alt: 'Dezelfde rij woningen met een afgewerkt antracietkleurig pannendak en dakvensters' },
    },
  },
  {
    id: 'renovatie-rode-pannen',
    tag: 'Renovatie · hellend dak',
    title: 'Oude pannen eraf, een nieuw rood pannendak erop',
    text: 'Het oude dak was verweerd en vol mos. Nu ligt er een nieuw dak met rode pannen.',
    service: { href: '/hellend-dak', label: 'Meer over hellende daken' },
    ba: {
      voor: { src: '/assets/voor_rood.webp', w: 1024, h: 676, alt: 'Luchtfoto van een woning met een oud, verweerd rood pannendak, vóór de renovatie' },
      na: { src: '/assets/na_rood.webp', w: 1024, h: 768, alt: 'Dezelfde woning met een nieuw rood pannendak na de renovatie' },
    },
  },
  {
    id: 'hellend-dak-stap-voor-stap',
    tag: 'Renovatie · hellend dak',
    title: 'Een recente werf, stap voor stap',
    text: 'Oude rode pannen eraf, nieuw onderdak, tengels en panlatten, en daarna nieuwe antracietkleurige pannen.',
    service: { href: '/hellend-dak', label: 'Meer over hellende daken' },
    photos: [
      werf('01', 'Voor: oude pannen vol mos en aanslag', 'Oude oranje dakpannen met mos en zwarte aanslag, vlak voor de renovatie'),
      werf('02', 'Oude en nieuwe pannen naast elkaar', 'Nieuwe antracietkleurige dakpannen naast de oude rode pannen, op nieuw onderdak en panlatten'),
      werf('03', 'Nieuw onderdak, tengels en panlatten', 'Dakvlak met nieuw blauw onderdak, tengels en panlatten rond een bakstenen schoorsteen'),
      werf('04', 'Aansluiting rond de schoorsteen', 'Metalen aansluiting rond een bakstenen schoorsteen op het nieuwe onderdak'),
      werf('05', 'Onze ploeg legt de nieuwe pannen', 'Dakwerker van INGBELG legt nieuwe dakpannen op de panlatten'),
      werf('06', 'De eerste rijen nieuwe pannen', 'Eerste rijen antracietkleurige dakpannen op het nieuwe onderdak, met zicht over de daken'),
      werf('07', 'Het afgewerkte dak', 'Afgewerkt hellend dak met nieuwe antracietkleurige dakpannen'),
      werf('08', 'Dakgoot en dakrand afgewerkt', 'Antracietkleurige dakgoot en dakrand onder de nieuwe dakpannen'),
    ],
  },
];
