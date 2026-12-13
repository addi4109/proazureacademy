import { z } from 'zod'

export const saveProfileSchema = z.object({
  profile: z
    .object({
      name: z.string().trim().max(120).optional().default(''),
      phone: z.string().trim().max(40).optional().default(''),
      location: z.string().trim().max(120).optional().default(''),
      course: z.string().trim().max(120).optional().default(''),
      class: z.string().trim().max(80).optional().default(''),
      department: z.string().trim().max(120).optional().default(''),
      bio: z.string().trim().max(2000).optional().default(''),
      options: z.array(z.string().trim().max(80)).max(20).optional().default([]),
      image: z.string().max(7000000).optional().default(''),
    })
    .optional(),
  name: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  location: z.string().trim().max(120).optional(),
  course: z.string().trim().max(120).optional(),
  class: z.string().trim().max(80).optional(),
  department: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(2000).optional(),
  options: z.array(z.string().trim().max(80)).max(20).optional(),
  image: z.string().max(7000000).optional(),
})
