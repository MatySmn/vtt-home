-- Data of the plugins, one object per plugin. It belongs to a scene, or to the
-- whole campaign without one. Only the plugins know what it means.
CREATE TABLE plugin_data (
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    scene_id    uuid,
    plugin_id   text NOT NULL,
    data        jsonb NOT NULL,
    UNIQUE NULLS NOT DISTINCT (campaign_id, scene_id, plugin_id),
    FOREIGN KEY (scene_id, campaign_id) REFERENCES scenes (id, campaign_id) ON DELETE CASCADE
);
