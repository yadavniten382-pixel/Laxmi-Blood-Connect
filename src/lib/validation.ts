import { z } from 'zod';

const bloodGroupEnum = z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z
  .object({
    full_name: z.string().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email address'),
    phone: z.string().min(7, 'Valid mobile phone number is required'),
    date_of_birth: z.string().optional().or(z.literal('')),
    age: z.preprocess(
      (val) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
      z
        .number({ error: 'Age is required' })
        .int('Enter a whole number for age')
        .min(1, 'Enter a valid age')
        .max(120, 'Enter a valid age')
    ),
    nagrita_number: z.string().max(40, 'Nagrita number is too long').optional().or(z.literal('')),
    blood_group: bloodGroupEnum,
    permanent_province_id: z.string().min(1, 'Select permanent province'),
    permanent_district_id: z.string().min(1, 'Select permanent district'),
    permanent_municipality_id: z.string().min(1, 'Select permanent municipality'),
    permanent_ward_id: z.string().min(1, 'Select permanent ward'),
    permanent_address: z.string().optional().or(z.literal('')),
    temporary_same_as_permanent: z.boolean().default(true),
    temporary_province_id: z.string().optional().or(z.literal('')),
    temporary_district_id: z.string().optional().or(z.literal('')),
    temporary_municipality_id: z.string().optional().or(z.literal('')),
    temporary_ward_id: z.string().optional().or(z.literal('')),
    temporary_address: z.string().optional().or(z.literal('')),
    address: z.string().optional().or(z.literal('')),
    has_donated_before: z.boolean().default(false),
    last_donation_date: z.string().optional().or(z.literal('')),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirm_password: z.string().min(8, 'Please confirm your password'),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirm_password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirm_password'],
        message: 'Passwords do not match',
      });
    }
    if (!data.temporary_same_as_permanent) {
      if (!data.temporary_province_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['temporary_province_id'],
          message: 'Select temporary province',
        });
      }
      if (!data.temporary_district_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['temporary_district_id'],
          message: 'Select temporary district',
        });
      }
      if (!data.temporary_municipality_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['temporary_municipality_id'],
          message: 'Select temporary municipality',
        });
      }
      if (!data.temporary_address || data.temporary_address.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['temporary_address'],
          message: 'Enter temporary street / tole address',
        });
      }
    }
  });

export const donorRegistrationSchema = z
  .object({
    full_name: z.string().min(2, 'Full name is required'),
    age: z.coerce.number().int('Enter a whole number for age').min(18, 'Donor age must be at least 18 years').max(65, 'Donor age must be 65 years or under'),
    blood_group: bloodGroupEnum,
    phone: z.string().min(7, 'Valid contact number is required'),
    email: z.string().email('Invalid email').optional().or(z.literal('')),
    province_id: z.string().min(1, 'Select permanent province'),
    district_id: z.string().min(1, 'Select permanent district'),
    municipality_id: z.string().min(1, 'Select permanent municipality'),
    ward_id: z.string().optional(),
    address: z.string().optional().or(z.literal('')),
    temporary_same_as_permanent: z.boolean().default(true),
    temporary_province_id: z.string().optional().or(z.literal('')),
    temporary_district_id: z.string().optional().or(z.literal('')),
    temporary_municipality_id: z.string().optional().or(z.literal('')),
    temporary_ward_id: z.string().optional().or(z.literal('')),
    temporary_address: z.string().optional().or(z.literal('')),
    last_donation_date: z.string().optional().or(z.literal('')),
    description: z.string().max(500, 'Keep description under 500 characters').optional(),
    public_display_consent: z.boolean(),
    show_phone_publicly: z.boolean().default(false),
    show_email_publicly: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (!data.temporary_same_as_permanent) {
      if (!data.temporary_province_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['temporary_province_id'],
          message: 'Select temporary province',
        });
      }
      if (!data.temporary_district_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['temporary_district_id'],
          message: 'Select temporary district',
        });
      }
      if (!data.temporary_municipality_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['temporary_municipality_id'],
          message: 'Select temporary municipality',
        });
      }
      if (!data.temporary_address || data.temporary_address.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['temporary_address'],
          message: 'Enter temporary street / tole address',
        });
      }
    }
  });

export const bloodRequestSchema = z.object({
  patient_name: z.string().min(2, 'Patient name is required'),
  required_blood_group: bloodGroupEnum,
  blood_component: z.string().max(120).optional().or(z.literal('')),
  hospital_name: z.string().min(2, 'Admitted hospital name is required'),
  department: z.string().max(100).optional().or(z.literal('')),
  bed_number: z.string().max(40).optional().or(z.literal('')),
  location: z.string().min(2, 'Address is required'),
  province_id: z.string().optional(),
  district_id: z.string().optional(),
  required_date: z.string().min(4, 'Required date is needed'),
  contact_details: z.string().min(7, 'Contact number is required'),
  urgency: z.enum(['critical', 'urgent', 'standard']),
  units_needed: z.coerce.number().min(1).max(20),
  additional_info: z.string().max(800).optional(),
  requisition_photo_url: z
    .string()
    .min(1, 'Please take or upload a photo of the hospital blood request form or doctor prescription'),
  target_donor_id: z.string().optional(),
});

export const donationFormSchema = z.object({
  donor_name: z.string().min(2, 'Donor name is required'),
  phone: z.string().min(7, 'Phone number is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  amount: z.coerce.number().min(10, 'Minimum amount is NPR 10'),
  transaction_reference: z.string().min(3, 'Transaction reference ID is required'),
  payment_date: z.string().min(4, 'Payment date is required'),
  message: z.string().max(400).optional(),
});

export const beneficiaryApplicationSchema = z.object({
  full_name: z.string().min(2, 'Full name is required'),
  case_title: z.string().min(5, 'Provide a concise case title'),
  contact_number: z.string().min(7, 'Contact number is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  province_id: z.string().min(1, 'Select a province'),
  district_id: z.string().min(1, 'Select a district'),
  municipality_id: z.string().min(1, 'Select a municipality'),
  address: z.string().min(3, 'Full address is required'),
  reason_for_assistance: z.string().min(3, 'Medical or humanitarian reason is required'),
  required_amount: z.coerce.number().min(500, 'Enter required amount in NPR'),
  detailed_description: z.string().min(20, 'Provide detailed context (at least 20 characters)'),
  bank_details: z.string().min(5, 'Bank or e-wallet payout details required for admin review'),
});

export const blogSubmissionSchema = z.object({
  title: z.string().min(5, 'Article title must be at least 5 characters'),
  category_id: z.string().min(1, 'Select a category'),
  custom_category: z.string().max(80, 'Keep custom category under 80 characters').optional().or(z.literal('')),
  excerpt: z.string().min(10, 'Brief summary is required').max(300),
  content_html: z.string().min(30, 'Article content is too short'),
});

export const feedbackSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  category: z.string().min(2, 'Select a category'),
  rating: z.coerce.number().min(1).max(5),
  message: z.string().min(5, 'Please write your feedback'),
});
