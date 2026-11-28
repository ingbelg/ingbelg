import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const services = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/services' }),
  schema: z.object({
    num: z.string(),
    title: z.string(),
    image: z.string(),
    imageWidth: z.number(),
    imageHeight: z.number(),
    description: z.string(),
    tags: z.array(z.string()),
    page: z.string().optional(), // pad naar de eigen dienstpagina, bv. "/hellend-dak"
    extra: z.object({ href: z.string(), label: z.string() }).optional(), // tweede verwijzing, bv. naar een uitlegpagina
    imageCredit: z.object({ author: z.string(), href: z.string(), license: z.string(), licenseHref: z.string() }).optional(), // foto van derden met CC-licentie: naamsvermelding op de foto
  }),
});

const gallery = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/gallery' }),
  schema: z.object({
    order: z.number(),
    image: z.string(),
    imageWidth: z.number(),
    imageHeight: z.number(),
    alt: z.string(),
    label: z.string(),
    caption: z.string(),
    size: z.enum(['normal', 'tall', 'wide', 'big']).default('normal'),
  }),
});

export const collections = { services, gallery };
