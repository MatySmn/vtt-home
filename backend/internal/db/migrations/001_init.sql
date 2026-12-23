CREATE TABLE campaigns (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name          text NOT NULL,
    display_key   text NOT NULL UNIQUE,
    live_scene_id uuid,
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE scenes (
    id             uuid PRIMARY KEY,
    campaign_id    uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    name           text NOT NULL,
    map_width      integer NOT NULL CHECK (map_width > 0),
    map_height     integer NOT NULL CHECK (map_height > 0),
    grid_cell_size double precision NOT NULL CHECK (grid_cell_size > 0),
    grid_offset_x  double precision NOT NULL,
    grid_offset_y  double precision NOT NULL,
    grid_visible   boolean NOT NULL,
    frame_x        double precision NOT NULL,
    frame_y        double precision NOT NULL,
    frame_width    double precision NOT NULL CHECK (frame_width > 0),
    created_at     timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, campaign_id)
);
CREATE INDEX scenes_campaign_idx ON scenes (campaign_id, created_at);

-- The live scene must belong to the same campaign. Deleting it clears the live scene.
ALTER TABLE campaigns ADD CONSTRAINT campaigns_live_scene_fk
    FOREIGN KEY (live_scene_id, id) REFERENCES scenes (id, campaign_id)
    ON DELETE SET NULL (live_scene_id);

CREATE TABLE token_images (
    id          uuid PRIMARY KEY,
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    name        text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, campaign_id)
);
CREATE INDEX token_images_campaign_idx ON token_images (campaign_id, created_at);

-- Positions are the token's center in map pixels; the size is in grid cells.
CREATE TABLE tokens (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid NOT NULL,
    scene_id    uuid NOT NULL,
    image_id    uuid NOT NULL,
    name        text NOT NULL,
    x           double precision NOT NULL,
    y           double precision NOT NULL,
    size        double precision NOT NULL CHECK (size > 0),
    created_at  timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (scene_id, campaign_id) REFERENCES scenes (id, campaign_id) ON DELETE CASCADE,
    FOREIGN KEY (image_id, campaign_id) REFERENCES token_images (id, campaign_id) ON DELETE CASCADE
);
CREATE INDEX tokens_scene_idx ON tokens (scene_id, created_at);
CREATE INDEX tokens_image_idx ON tokens (image_id);
