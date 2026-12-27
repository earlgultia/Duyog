-- Keep profiles in sync with the additional registration metadata from the app.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, display_name, instrument_role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name',''),
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name',''),
    nullif(new.raw_user_meta_data ->> 'instrument_role','')
  ) on conflict (id) do nothing;
  return new;
end;
$$;
