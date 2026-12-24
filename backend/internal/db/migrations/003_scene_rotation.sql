-- A scene can be turned in quarter turns, e.g. so a tall map fills a wide
-- display. Tokens, grid and frame keep their map coordinates.
ALTER TABLE scenes ADD COLUMN rotation smallint NOT NULL DEFAULT 0
    CHECK (rotation IN (0, 90, 180, 270));
