CREATE SCHEMA auth;
CREATE TABLE auth.users (
 id serial PRIMARY KEY, login text UNIQUE NOT NULL,
 role text NOT NULL CHECK(role IN ('app_user','app_admin')),
 name text NOT NULL, pass_hash text NOT NULL
);
CREATE TABLE auth.session (sid varchar PRIMARY KEY, sess json NOT NULL, expire timestamp NOT NULL);
CREATE INDEX ON auth.session(expire);
CREATE TABLE areas(id serial PRIMARY KEY, name varchar(64) UNIQUE NOT NULL);
CREATE TABLE statuses(id serial PRIMARY KEY, name varchar(64) UNIQUE NOT NULL);
INSERT INTO areas(name) VALUES ('Сборка'),('Сварка'),('Механообработка'),('Упаковка');
INSERT INTO statuses(name) VALUES ('Новая'),('В работе'),('Приостановлена'),('Закрыта');
CREATE TABLE reports(
 id serial PRIMARY KEY,
 code varchar(24) UNIQUE NOT NULL CHECK(trim(code) <> ''),
 area_id integer NOT NULL REFERENCES areas,
 status_id integer NOT NULL DEFAULT 1 REFERENCES statuses,
 author_id integer NOT NULL REFERENCES auth.users,
 transcript text NOT NULL CHECK(length(trim(transcript)) >= 5),
 note text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT USAGE ON SCHEMA auth TO shift_api;
GRANT SELECT ON auth.users, areas, statuses TO shift_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON auth.session, reports TO shift_api;
GRANT USAGE ON SEQUENCE reports_id_seq TO shift_api;
