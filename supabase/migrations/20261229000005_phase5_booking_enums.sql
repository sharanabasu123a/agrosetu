-- Phase 5 (Part 1): Extend booking_status enum with Pending Confirmation & Disputed
-- Must execute prior to referencing new enum defaults/literals in Phase 5 Part 2.

alter type public.booking_status add value if not exists 'pending_confirmation' before 'confirmed';
alter type public.booking_status add value if not exists 'disputed' after 'cancelled';
