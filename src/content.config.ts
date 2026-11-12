import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string().trim().min(1),
    date: z.coerce.date(),
    description: z.string().min(1),
    tags: z.array(z.string()).min(1),
    image: z.string().startsWith('/images/').optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
