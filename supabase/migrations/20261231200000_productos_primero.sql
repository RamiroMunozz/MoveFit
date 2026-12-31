-- Los productos nuevos se muestran primero, en el panel y en la tienda. Las dos
-- lecturas ordenan por position ascendente, así que un alta toma la posición
-- anterior a la menor. Editar no la cambia.

-- Vale para lo que crea el dueño sin indicar una posición (el valor por defecto
-- es 0). No limita a los comandos locales, que la escriben siempre. La función
-- guardar_producto toma antes un bloqueo, así que dos altas no empatan.
create function private.poner_primero() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  new.position := coalesce((select min(position) from public.products), 0) - 1;
  return new;
end
$$;
revoke all on function private.poner_primero() from public;

create trigger products_nuevos_primero
  before insert on public.products
  for each row
  when (current_user = 'authenticated' and new.position = 0)
  execute function private.poner_primero();
