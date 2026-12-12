-- =============================================================================
-- Seed: El Valle de Tandil (18 hoyos)
--
-- ⚠️  Los puntos de los hoyos son SINTÉTICOS: están dentro del contorno real de la
-- cancha según OpenStreetMap (relación 15902182), pero no corresponden a los tees
-- ni greens reales (los greens son polígonos aproximados). Pares y handicaps también son
-- genéricos (par 72).
-- Corregilos desde el panel: Admin → El Valle de Tandil → cada hoyo.
-- =============================================================================

insert into public.clubs (id, name, slug, city, province, country, contact_email)
values ('00000000-0000-4000-a000-000000000001', 'El Valle de Tandil Golf Club', 'el-valle-de-tandil',
        'Tandil', 'Buenos Aires', 'AR', null)
on conflict (id) do nothing;

insert into public.courses (id, club_id, name, holes_count, city, address, is_active)
values ('00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000001',
        'El Valle de Tandil', 18, 'Tandil', 'Av. Don Bosco y Ceferino Namuncurá', true)
on conflict (id) do nothing;

with v(number, par, handicap, tee, gf, gc, gb) as (values
  (1, 4, 7, extensions.st_setsrid(extensions.st_makepoint(-59.1035, -37.3695), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.100026, -37.3694999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0998902, -37.3694999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0997544, -37.3694999), 4326)::extensions.geography),
  (2, 4, 3, extensions.st_setsrid(extensions.st_makepoint(-59.0996073, -37.3694999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0959523, -37.3694998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0958165, -37.3694998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0956807, -37.3694998), 4326)::extensions.geography),
  (3, 3, 15, extensions.st_setsrid(extensions.st_makepoint(-59.0955336, -37.3694998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0937909, -37.3694998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0936552, -37.3694998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0935194, -37.3694998), 4326)::extensions.geography),
  (4, 5, 11, extensions.st_setsrid(extensions.st_makepoint(-59.0933723, -37.3694998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.088563, -37.3694997), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0884272, -37.3694997), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0882914, -37.3694997), 4326)::extensions.geography),
  (5, 4, 1, extensions.st_setsrid(extensions.st_makepoint(-59.0878, -37.3706), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0915456, -37.3705999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0916814, -37.3705999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0918172, -37.3705999), 4326)::extensions.geography),
  (6, 4, 9, extensions.st_setsrid(extensions.st_makepoint(-59.0919643, -37.3705999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0954383, -37.3705998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0955741, -37.3705998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0957099, -37.3705998), 4326)::extensions.geography),
  (7, 3, 17, extensions.st_setsrid(extensions.st_makepoint(-59.095857, -37.3705998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0974186, -37.3705998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0975544, -37.3705998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0976902, -37.3705998), 4326)::extensions.geography),
  (8, 4, 5, extensions.st_setsrid(extensions.st_makepoint(-59.0978373, -37.3705998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.1016735, -37.3705997), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.1018093, -37.3705997), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.101945, -37.3705997), 4326)::extensions.geography),
  (9, 5, 13, extensions.st_setsrid(extensions.st_makepoint(-59.1035, -37.3717), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0986906, -37.3716999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0985548, -37.3716999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.098419, -37.3716999), 4326)::extensions.geography),
  (10, 4, 8, extensions.st_setsrid(extensions.st_makepoint(-59.0982719, -37.3716999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0945262, -37.3716998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0943904, -37.3716998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0942546, -37.3716998), 4326)::extensions.geography),
  (11, 3, 16, extensions.st_setsrid(extensions.st_makepoint(-59.0941075, -37.3716998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0927269, -37.3716998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0925911, -37.3716998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0924553, -37.3716998), 4326)::extensions.geography),
  (12, 5, 4, extensions.st_setsrid(extensions.st_makepoint(-59.0878, -37.3728), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0927, -37.3727999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0928358, -37.3727999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0929716, -37.3727999), 4326)::extensions.geography),
  (13, 4, 2, extensions.st_setsrid(extensions.st_makepoint(-59.0931187, -37.3727999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.096955, -37.3727998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0970908, -37.3727998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0972266, -37.3727998), 4326)::extensions.geography),
  (14, 4, 12, extensions.st_setsrid(extensions.st_makepoint(-59.0973737, -37.3727998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.1009384, -37.3727997), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.1010742, -37.3727997), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.10121, -37.3727997), 4326)::extensions.geography),
  (15, 4, 10, extensions.st_setsrid(extensions.st_makepoint(-59.1035, -37.3739), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0997542, -37.3738999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0996184, -37.3738999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0994826, -37.3738999), 4326)::extensions.geography),
  (16, 3, 18, extensions.st_setsrid(extensions.st_makepoint(-59.0993355, -37.3738999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0979549, -37.3738999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0978191, -37.3738999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0976833, -37.3738999), 4326)::extensions.geography),
  (17, 5, 6, extensions.st_setsrid(extensions.st_makepoint(-59.0975362, -37.3738999), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0926361, -37.3738998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0925003, -37.3738998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0923645, -37.3738998), 4326)::extensions.geography),
  (18, 4, 14, extensions.st_setsrid(extensions.st_makepoint(-59.0922174, -37.3738998), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0883811, -37.3738997), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0882453, -37.3738997), 4326)::extensions.geography,
      extensions.st_setsrid(extensions.st_makepoint(-59.0881095, -37.3738997), 4326)::extensions.geography)
),
ins as (
  insert into public.holes (course_id, number, par, handicap, tee, points_meta)
  select '00000000-0000-4000-a000-000000000101', v.number, v.par, v.handicap, v.tee, '{"tee":{"source":"seed"}}'::jsonb
  from v
  on conflict (course_id, number) do nothing
  returning id, number
)
-- Green aproximado (cápsula entre entrada y fondo); se redibuja en el editor.
insert into public.hole_features (hole_id, kind, geom, meta)
select ins.id, 'green', public.approx_green(v.gf, v.gc, v.gb), '{"source":"approx"}'::jsonb
from ins join v using (number);
