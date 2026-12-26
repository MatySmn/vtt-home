-- Maps without a grid. The cell size still gives the tokens their size.
ALTER TABLE scenes
    DROP CONSTRAINT scenes_grid_type_check,
    ADD CONSTRAINT scenes_grid_type_check CHECK (grid_type IN ('square', 'hex-pointy', 'hex-flat', 'none'));
