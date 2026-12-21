-- Build of the app that synced each activation; the minimum supported build lives in the portal (server/versionApp.js).

alter table public.activaciones
  add column app_build integer check (app_build > 0);

comment on column public.activaciones.app_build is 'versionCode of the app build that last synced the row; null for builds up to 93.';
