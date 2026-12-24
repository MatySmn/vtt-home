-- Grids can also be made of hexagons, with a corner (pointy) or a side (flat)
-- at the top of the map. The offset is the top-left corner of the box around
-- one cell, as for squares.
ALTER TABLE scenes ADD COLUMN grid_type text NOT NULL DEFAULT 'square'
    CHECK (grid_type IN ('square', 'hex-pointy', 'hex-flat'));
