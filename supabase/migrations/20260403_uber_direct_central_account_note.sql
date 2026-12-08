-- Uber Direct central-account pivot (documentation-only migration).
-- Per-store uber_customer_id / uber_client_id / uber_client_secret remain nullable
-- and unused. Production auth uses env UBER_CLIENT_ID, UBER_CLIENT_SECRET, UBER_CUSTOMER_ID.
-- No schema drops — keep columns for backward compatibility.

COMMENT ON COLUMN public.sites.uber_customer_id IS
  'UNUSED (central account). Platform env UBER_CUSTOMER_ID is authoritative.';
COMMENT ON COLUMN public.sites.uber_client_id IS
  'UNUSED (central account). Platform env UBER_CLIENT_ID is authoritative.';
COMMENT ON COLUMN public.sites.uber_client_secret IS
  'UNUSED (central account). Platform env UBER_CLIENT_SECRET is authoritative.';
COMMENT ON COLUMN public.sites.uber_direct_enabled IS
  'Lojista one-click toggle for Uber Direct via MyStore central account.';
COMMENT ON COLUMN public.sites.uber_pickup_address IS
  'Required store pickup address when uber_direct_enabled.';
COMMENT ON COLUMN public.sites.uber_pickup_phone IS
  'Required store pickup phone (+55…) when uber_direct_enabled.';
