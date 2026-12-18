-- zl_pull privacy patch for Kitchen Prep (zl)
-- Apply after the v10 client is deployed.
-- Previous stations receive only a deletion tombstone, never the destination station's record.
CREATE OR REPLACE FUNCTION public.zl_pull(p_kitchen text, p_since bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_k text; v_r text;
begin
  select r.o_kitchen, r.o_role into v_k, v_r from zl_resolve(p_kitchen) r;
  return coalesce((
    select jsonb_agg(jsonb_build_object('srv', srv, 'data', data) order by srv)
    from (
      select srv,
             case
               when v_r <> 'admin' and data->>'st' is distinct from v_r then
                 jsonb_build_object(
                   'id', data->>'id',
                   'st', v_r,
                   'del', true,
                   'ts', data->'ts'
                 )
               else data
             end as data
        from zl_items
       where kitchen = v_k
         and srv > p_since
         and (v_r = 'admin' or data->>'st' = v_r or v_r = any(pst))
       order by srv
       limit 2000
    ) s
  ), '[]'::jsonb);
end
$function$;
