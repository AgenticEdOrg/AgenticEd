-- Apply before deploying country tracking. Stores only distinct country codes.
-- Public client analytics are approximate and spoofable, not audit evidence.
create table if not exists public.visit_countries (
  code text primary key check (code = any(string_to_array('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW', ' ')))
);
alter table public.visit_countries enable row level security;
revoke all on public.visit_countries from public, anon, authenticated;

create or replace function public.record_visit_country(country_code text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.visit_countries(code) values (country_code)
  on conflict (code) do nothing;
$$;
revoke all on function public.record_visit_country(text) from public;
grant execute on function public.record_visit_country(text) to anon, authenticated;

create or replace function public.get_learning_reach_stats()
returns table(countries bigint)
language sql security definer set search_path = '' stable
as $$
  select count(*) from public.visit_countries;
$$;
revoke all on function public.get_learning_reach_stats() from public;
grant execute on function public.get_learning_reach_stats() to anon, authenticated;
