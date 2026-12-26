import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Enter your registered email address or mobile number.'),
  password: z.string().min(1, 'Password is required.'),
});

export const signupSchema = z
  .object({
    account_type: z.enum(['farmer','home_gardener','agri_buyer']).default('farmer'),
    full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
    email: z.string().trim().email('Enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .regex(/^(\+?[1-9]\d{7,14}|03\d{9})$/, 'Enter a valid Pakistani (+923001234567 or 03001234567) or international phone number.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/\d/, 'Include at least one number.'),
    confirm_password: z.string().min(1, 'Confirm your password.'),
    province: z.string().trim().min(2, 'Province is required.'),
    district: z.string().trim().min(2, 'District is required.'),
    tehsil_or_city: z.string().trim().optional(),
    village_or_locality: z.string().trim().optional(),
    farming_experience_years: z.string().optional(),
    farm_management_type: z.string().optional(),
    accept_terms: z.boolean().refine(v => v === true, 'You must accept the Terms & Conditions.'),
    accept_privacy: z.boolean().refine(v => v === true, 'You must accept the Privacy Policy.'),
    accept_account_processing: z
      .boolean()
      .refine(v => v === true, 'Account processing consent is required.'),
    optional_data_sharing: z.boolean().optional(),
  })
  .refine(data => data.password === data.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match.',
  });

export const resetPasswordSchema = z
  .object({
    identifier: z.string().trim().min(3, 'Registered email or phone is required.'),
    recovery_code: z.string().trim().min(6, 'Enter the 6-digit recovery code.'),
    new_password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/\d/, 'Include at least one number.'),
    confirm_password: z.string().min(1, 'Confirm your new password.'),
  })
  .refine(data => data.new_password === data.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match.',
  });
