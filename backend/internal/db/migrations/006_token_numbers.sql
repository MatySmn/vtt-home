-- Monsters are told apart by a number. The members of a group share it and
-- have a letter of their own, counted from 0 for "a".
ALTER TABLE tokens
    ADD COLUMN number integer CHECK (number > 0),
    ADD COLUMN member integer CHECK (member >= 0),
    ADD CONSTRAINT tokens_member_needs_number CHECK (member IS NULL OR number IS NOT NULL);

-- Tokens with this image are player characters. They show no number.
ALTER TABLE token_images ADD COLUMN is_player boolean NOT NULL DEFAULT false;
