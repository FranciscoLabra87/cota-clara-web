-- Baja lógica de una propiedad. Borrar desde el panel ya no borra la fila:
-- marca la fecha de baja y la despublica, así sale del sitio al tiro pero
-- conserva fotos, CRM, visitas y fichas para poder reactivarla.
-- NULL = activa. Con fecha = dada de baja.
ALTER TABLE propiedades ADD COLUMN baja_en TEXT;
