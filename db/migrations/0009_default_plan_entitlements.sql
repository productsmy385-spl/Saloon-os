UPDATE plans SET features = jsonb_build_object(
  'appointments', true, 'customers', true, 'services', true,
  'pointOfSale', true, 'inventory', true, 'reports', true,
  'publicBooking', true, 'staff', true
) || COALESCE(features, '{}'::jsonb)
WHERE features = '{}'::jsonb;
