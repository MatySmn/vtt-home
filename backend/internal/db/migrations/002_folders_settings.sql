-- Campaigns get a cover image, settings for the core and plugins, and the
-- time the game master last opened them.
ALTER TABLE campaigns
    ADD COLUMN cover_image_id uuid,
    ADD COLUMN settings jsonb NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN opened_at timestamptz;

-- Grid cells are measured separately in both directions, so slightly
-- distorted maps can be aligned too.
ALTER TABLE scenes RENAME COLUMN grid_cell_size TO grid_cell_width;
ALTER TABLE scenes ADD COLUMN grid_cell_height double precision;
UPDATE scenes SET grid_cell_height = grid_cell_width;
ALTER TABLE scenes
    ALTER COLUMN grid_cell_height SET NOT NULL,
    ADD CONSTRAINT scenes_grid_cell_height_check CHECK (grid_cell_height > 0);

-- Nested folders, one tree for scenes and one for token images. The parent
-- must be a folder of the same kind in the same campaign.
CREATE TABLE folders (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    kind        text NOT NULL CHECK (kind IN ('scene', 'token')),
    parent_id   uuid,
    name        text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, campaign_id),
    UNIQUE (id, campaign_id, kind),
    FOREIGN KEY (parent_id, campaign_id, kind) REFERENCES folders (id, campaign_id, kind) ON DELETE SET NULL (parent_id)
);
CREATE INDEX folders_campaign_idx ON folders (campaign_id, kind);

ALTER TABLE scenes ADD COLUMN folder_id uuid;
ALTER TABLE scenes ADD FOREIGN KEY (folder_id, campaign_id) REFERENCES folders (id, campaign_id) ON DELETE SET NULL (folder_id);
ALTER TABLE token_images ADD COLUMN folder_id uuid;
ALTER TABLE token_images ADD FOREIGN KEY (folder_id, campaign_id) REFERENCES folders (id, campaign_id) ON DELETE SET NULL (folder_id);
