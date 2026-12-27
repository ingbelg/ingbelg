/* Realisaties: echte werven van INGBELG, voor de pagina /realisaties.
   Enkel wat op de foto's te zien is of wat de zaakvoerder bevestigt. Gemeente, oppervlakte en duur
   pas invullen als hij ze doorgeeft (velden zijn optioneel). Nieuwe werf = één object hieronder + foto's
   in public/assets/ (WebP via sharp). Voor/na alleen met twee foto's vanaf hetzelfde standpunt. */
import type { Img, WerfPhoto } from '../types/pages';

/** Soort werk: knoppen bovenaan de pagina (filter). */
export const SOORTEN = { hellend: 'Hellende daken', plat: 'Platte daken', timmer: 'Dakkapel en timmerwerk', gevel: 'Gevelbekleding' } as const;
export type Soort = keyof typeof SOORTEN;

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
  mozaiek?: WerfPhoto[]; // afgewerkt dak: eerste foto groot, de andere klein (5 of 3 foto's)
  photo?: Img;           // één foto naast de tekst
  soorten: Soort[];      // voor de filterknoppen
}

const werf = (nr: string, caption: string, alt: string): WerfPhoto => ({
  src: `/assets/werven/hellend-dak-${nr}.webp`,
  srcset: `/assets/werven/hellend-dak-${nr}-480.webp 480w, /assets/werven/hellend-dak-${nr}.webp 720w`,
  w: 720, h: 960, caption, alt,
});

/** Dronefoto's 3:4 (900 × 1440 max.); de eerste van een mozaïek is groter. */
const drone = (naam: string, caption: string, alt: string, groot = false): WerfPhoto => ({
  src: `/assets/werven/${naam}.webp`,
  srcset: `/assets/werven/${naam}-${groot ? 640 : 480}.webp ${groot ? 640 : 480}w, /assets/werven/${naam}.webp ${groot ? 1080 : 900}w`,
  w: groot ? 1080 : 900, h: groot ? 1440 : 1200, caption, alt,
});

export const PROJECTS: Project[] = [
  {
    id: 'witte-woning-dakkapel',
    tag: 'Hellend dak · foto\'s december 2026',
    title: 'Eén doorlopend pannendak op een grote woning',
    text: 'Hoofddak, brede dakkapel, garage en uitbouw liggen in dezelfde antracietkleurige pannen. Bovenaan zitten drie dakvensters naast elkaar, achteraan liggen zonnepanelen.',
    soorten: ['hellend', 'timmer'],
    service: { href: '/hellend-dak', label: 'Meer over hellende daken' },
    mozaiek: [
      drone('villa-01', 'Dakkapel, dakvensters en garage in dezelfde pannen', 'Antracietkleurig pannendak met brede dakkapel, drie dakvensters en een garage met zadeldak', true),
      drone('villa-02', 'De voorgevel', 'Voorzijde van een witte woning met een antracietkleurig pannendak en dakkapel'),
      drone('villa-03', 'Van bovenaf', 'Dronefoto van een witte woning met een antracietkleurig pannendak, dakkapel en garage'),
      drone('villa-04', 'Achterkant met zonnepanelen', 'Achterzijde van een witte woning: antracietkleurig pannendak met twee rijen zonnepanelen en een uitbouw'),
      drone('villa-05', 'Aansluiting met de garage', 'Garage met zadeldak die aansluit op het hoofddak met dakkapel'),
    ],
  },
  {
    id: 'renovatie-rode-pannen',
    tag: 'Renovatie · hellend dak',
    title: 'Oude pannen eraf, een nieuw rood pannendak erop',
    text: 'Het oude dak was verweerd en vol mos. Nu ligt er een nieuw dak met rode pannen.',
    soorten: ['hellend'],
    service: { href: '/hellend-dak', label: 'Meer over hellende daken' },
    ba: {
      voor: { src: '/assets/voor_rood.webp', w: 1024, h: 676, alt: 'Luchtfoto van een woning met een oud, verweerd rood pannendak, vóór de renovatie' },
      na: { src: '/assets/na_rood.webp', w: 1024, h: 768, alt: 'Dezelfde woning met een nieuw rood pannendak na de renovatie' },
    },
  },
  {
    id: 'halfopen-dakkapel',
    tag: 'Hellend dak + dakkapel · foto\'s december 2026',
    title: 'Nieuwe pannen en een zwarte dakkapel',
    text: 'Een bakstenen woning met een antracietkleurig pannendak. In het achterste dakvlak zit een dakkapel met zwarte bekleding, en de pannen sluiten er rondom op aan.',
    soorten: ['hellend', 'timmer'],
    service: { href: '/dakkapel-timmerwerken', label: 'Meer over dakkapellen en timmerwerk' },
    mozaiek: [
      drone('dakkapel-01', 'De dakkapel met zwarte bekleding', 'Bakstenen woning met een antracietkleurig pannendak en een dakkapel met zwarte bekleding', true),
      drone('dakkapel-02', 'Het dak aan de straatkant', 'Dronefoto van een antracietkleurig pannendak naast het oranje pannendak van de buren'),
      drone('dakkapel-03', 'Achterkant met stelling', 'Achterzijde van de woning met dakkapel en stelling'),
      drone('dakkapel-04', 'Nok en gevelrand', 'Antracietkleurig dakvlak met nok en gevelrand op een bakstenen woning'),
      drone('dakkapel-05', 'Onze bestelwagen en de pannen voor de deur', 'Bestelwagen van INGBELG voor de woning, met stapels dakpannen op een pallet'),
    ],
  },
  {
    id: 'nieuwbouw-antraciet',
    tag: 'Nieuwbouw · hellend dak',
    title: 'Nieuwbouw: van dakconstructie tot pannendak',
    text: 'Van open dakconstructie tot afgewerkt pannendak met antracietkleurige pannen en dakvensters.',
    soorten: ['hellend'],
    service: { href: '/hellend-dak', label: 'Meer over hellende daken' },
    ba: {
      voor: { src: '/assets/voor_antrociet.webp', w: 1024, h: 768, alt: 'Luchtfoto van een rij nieuwbouwwoningen met een open dakconstructie, vóór de dakwerken' },
      na: { src: '/assets/na_antrociet.webp', w: 1024, h: 576, alt: 'Dezelfde rij woningen met een afgewerkt antracietkleurig pannendak en dakvensters' },
    },
  },
  {
    id: 'hellend-dak-stap-voor-stap',
    tag: 'Renovatie · hellend dak',
    title: 'Een hoekpand, stap voor stap',
    text: 'Oude rode pannen eraf, nieuw onderdak, tengels en panlatten, en daarna nieuwe antracietkleurige pannen. Op de laatste vier foto\'s ziet u het resultaat.',
    soorten: ['hellend'],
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
      werf('09', 'Het hele dak van bovenaf', 'Dronefoto van een hoekpand met een nieuw antracietkleurig pannendak, de stelling staat er nog'),
      werf('10', 'De hoek met de grote schoorsteen', 'Antracietkleurig pannendak van een hoekpand met een bakstenen schoorsteen en een wolfseind'),
      werf('11', 'Achterkant met dakvenster', 'Achterste dakvlak met nieuwe antracietkleurige pannen en een dakvenster'),
      werf('12', 'Kilgoot en dakrand achteraan', 'Twee dakvlakken met antracietkleurige pannen die in een kilgoot samenkomen, boven een bakstenen gevel'),
    ],
  },
  {
    id: 'leien-dak',
    tag: 'Hellend dak · leien',
    title: 'Een leien dak met zonnepanelen',
    text: 'Een schilddak in leien, met zonnepanelen op één dakvlak en een klein plat dak met lichtkoepel achteraan.',
    soorten: ['hellend'],
    service: { href: '/hellend-dak', label: 'Meer over hellende daken' },
    photo: { src: '/assets/work/work-01.webp', w: 1600, h: 900, alt: 'Luchtfoto van een woning met een leien dak, zonnepanelen op één dakvlak en een plat dak met lichtkoepel' },
  },
  {
    id: 'plat-dak-epdm',
    tag: 'Plat dak · EPDM',
    title: 'Plat dak in EPDM',
    text: 'Een zwart EPDM-dak met opstaande, afgewerkte dakranden. Links onderaan ziet u het onderdak en de panlatten van het hellende dak ernaast.',
    soorten: ['plat'],
    service: { href: '/plat-dak-epdm', label: 'Meer over platte daken' },
    photo: { src: '/assets/services/platte-daken-nieuw.webp', w: 1600, h: 1411, alt: 'Plat dak met zwarte EPDM en afgewerkte dakranden, naast een hellend dak met onderdak en panlatten' },
  },
  {
    id: 'dakopbouw-gevelpanelen',
    tag: 'Plat dak + gevelbekleding',
    title: 'Dakopbouw met gevelpanelen',
    text: 'Een opbouw met lichtgrijze gevelpanelen, een groot schuifraam en een plat dak ervoor.',
    soorten: ['plat', 'gevel'],
    service: { href: '/gevelbekleding', label: 'Meer over gevelbekleding' },
    photo: { src: '/assets/work/work-07.webp', w: 1024, h: 576, alt: 'Dakopbouw met lichtgrijze gevelpanelen en een schuifraam, met een plat dak ervoor' },
  },
  {
    id: 'rijwoningen-antraciet',
    tag: 'Hellend dak · foto\'s december 2026',
    title: 'Antracietkleurige pannen in een gesloten straat',
    text: 'Bij een rijwoning telt vooral de aansluiting: de nieuwe pannen lopen tot tegen het dak van de buren. Met dakvensters voor licht op zolder.',
    soorten: ['hellend'],
    service: { href: '/hellend-dak', label: 'Meer over hellende daken' },
    mozaiek: [
      drone('rijwoning-01', 'Dakvlakken met dakvensters', 'Antracietkleurige pannendaken met dakvensters op rijwoningen', true),
      drone('rijwoning-02', 'Vanaf de straatkant', 'Dronefoto van rijwoningen met antracietkleurige pannendaken en dakvensters'),
      drone('rijwoning-03', 'Aansluiting op het dak van de buren', 'Antracietkleurige pannen die aansluiten op het oranje pannendak van de buren'),
    ],
  },
  {
    id: 'houten-dakconstructie',
    tag: 'Timmerwerk',
    title: 'Een nieuwe houten dakconstructie',
    text: 'Het houten skelet van een nieuwe dakconstructie, voor er dakbedekking op komt.',
    soorten: ['timmer'],
    service: { href: '/dakkapel-timmerwerken', label: 'Meer over dakkapellen en timmerwerk' },
    photo: { src: '/assets/services/timmerwerken.webp', w: 1024, h: 768, alt: 'Open houten dakconstructie op een woning, met zicht over de daken' },
  },
];
