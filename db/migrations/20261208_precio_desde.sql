-- Precio inicial informado cuando un proyecto todavía no tiene inventario cargado.
ALTER TABLE propiedades ADD COLUMN precio_desde INTEGER NOT NULL DEFAULT 0 CHECK(precio_desde IN (0, 1));
