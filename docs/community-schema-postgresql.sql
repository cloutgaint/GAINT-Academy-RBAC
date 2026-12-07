-- Review-only additive schema for the catalogue workflows. No deployed DB was modified.

BEGIN;


CREATE TABLE community_items (
	id SERIAL NOT NULL,
	tenant_id INTEGER NOT NULL,
	campus_id INTEGER NOT NULL,
	kind VARCHAR(24) NOT NULL,
	created_by INTEGER NOT NULL,
	group_id INTEGER,
	title VARCHAR(180) NOT NULL,
	details TEXT NOT NULL,
	status VARCHAR(12) NOT NULL,
	starts_at VARCHAR(40) NOT NULL,
	ends_at VARCHAR(40) NOT NULL,
	data_json TEXT NOT NULL,
	capacity INTEGER,
	enrolled INTEGER NOT NULL,
	version INTEGER NOT NULL,
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(created_by) REFERENCES users (id),
	FOREIGN KEY(group_id) REFERENCES academic_groups (id)
)

;

CREATE INDEX ix_community_items_campus_id ON community_items (campus_id);

CREATE INDEX ix_community_items_created_by ON community_items (created_by);

CREATE INDEX ix_community_items_group_id ON community_items (group_id);

CREATE INDEX ix_community_items_kind ON community_items (kind);

CREATE INDEX ix_community_items_scope ON community_items (tenant_id, campus_id, kind, status);

CREATE INDEX ix_community_items_tenant_id ON community_items (tenant_id);


CREATE TABLE community_participations (
	id SERIAL NOT NULL,
	tenant_id INTEGER NOT NULL,
	item_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	status VARCHAR(16) NOT NULL,
	data_json TEXT NOT NULL,
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	CONSTRAINT uq_community_participant UNIQUE (item_id, user_id),
	FOREIGN KEY(item_id) REFERENCES community_items (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
)

;

CREATE INDEX ix_community_participations_item_id ON community_participations (item_id);

CREATE INDEX ix_community_participations_tenant_id ON community_participations (tenant_id);

CREATE INDEX ix_community_participations_user_id ON community_participations (user_id);


CREATE TABLE community_posts (
	id SERIAL NOT NULL,
	tenant_id INTEGER NOT NULL,
	item_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	parent_id INTEGER,
	body TEXT NOT NULL,
	removed BOOLEAN NOT NULL,
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(item_id) REFERENCES community_items (id),
	FOREIGN KEY(user_id) REFERENCES users (id),
	FOREIGN KEY(parent_id) REFERENCES community_posts (id)
)

;

CREATE INDEX ix_community_posts_item_id ON community_posts (item_id);

CREATE INDEX ix_community_posts_tenant_id ON community_posts (tenant_id);


CREATE TABLE community_assets (
	id SERIAL NOT NULL,
	tenant_id INTEGER NOT NULL,
	item_id INTEGER NOT NULL,
	filename VARCHAR(180) NOT NULL,
	mime VARCHAR(80) NOT NULL,
	content BYTEA NOT NULL,
	digest VARCHAR(64) NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(item_id) REFERENCES community_items (id)
)

;

CREATE INDEX ix_community_assets_item_id ON community_assets (item_id);

CREATE INDEX ix_community_assets_tenant_id ON community_assets (tenant_id);


CREATE TABLE birthday_greetings (
	id SERIAL NOT NULL,
	tenant_id INTEGER NOT NULL,
	sender_id INTEGER NOT NULL,
	recipient_id INTEGER NOT NULL,
	day VARCHAR(10) NOT NULL,
	message_id INTEGER NOT NULL,
	PRIMARY KEY (id),
	CONSTRAINT uq_birthday_greeting UNIQUE (tenant_id, sender_id, recipient_id, day),
	FOREIGN KEY(sender_id) REFERENCES users (id),
	FOREIGN KEY(recipient_id) REFERENCES users (id),
	FOREIGN KEY(message_id) REFERENCES communication_messages (id)
)

;

CREATE INDEX ix_birthday_greetings_tenant_id ON birthday_greetings (tenant_id);

COMMIT;
