-- ПромСигнал: схема БД для итогового проекта по курсу «Веб-разработка».
-- PostgreSQL 14+

CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE IF NOT EXISTS auth.users (
    id          serial PRIMARY KEY,
    login       text NOT NULL UNIQUE,
    role        text NOT NULL CHECK (role IN ('app_user', 'app_admin')),
    name        text NOT NULL,
    pass_hash   text NOT NULL
);

CREATE TABLE IF NOT EXISTS request_statuses (
    id      serial PRIMARY KEY,
    code    character varying(24) NOT NULL UNIQUE,
    name    character varying(64) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS request_categories (
    id      serial PRIMARY KEY,
    name    character varying(64) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS equipment (
    id      serial PRIMARY KEY,
    code    character varying(20) NOT NULL UNIQUE,
    name    character varying(120) NOT NULL UNIQUE,
    area    character varying(100) NOT NULL,
    state   character varying(32) NOT NULL DEFAULT 'Работает'
            CHECK (state IN ('Работает', 'Требует внимания', 'Остановлен')),
    health  integer NOT NULL DEFAULT 100 CHECK (health BETWEEN 0 AND 100),
    next_maintenance character varying(32)
);

CREATE SEQUENCE IF NOT EXISTS request_number_seq START WITH 250;

CREATE TABLE IF NOT EXISTS requests (
    id              serial PRIMARY KEY,
    request_number character varying(20) NOT NULL UNIQUE
                    DEFAULT ('PS-' || lpad(nextval('request_number_seq')::text, 4, '0')),
    title           character varying(120) NOT NULL,
    description     character varying(1000) NOT NULL,
    category_id     integer NOT NULL REFERENCES request_categories(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    status_id       integer NOT NULL REFERENCES request_statuses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    priority        character varying(20) NOT NULL
                    CHECK (priority IN ('critical', 'high', 'normal', 'low')),
    equipment_id    integer REFERENCES equipment(id) ON UPDATE CASCADE ON DELETE SET NULL,
    area            character varying(100) NOT NULL,
    reporter        character varying(100) NOT NULL,
    contact         character varying(100),
    created_by      integer REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at      timestamp with time zone NOT NULL DEFAULT now(),
    updated_at      timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS request_history (
    id          serial PRIMARY KEY,
    request_id  integer NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
    user_id     integer REFERENCES auth.users(id) ON DELETE SET NULL,
    event       character varying(120) NOT NULL,
    details     character varying(500) NOT NULL DEFAULT '',
    created_at  timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status_id);
CREATE INDEX IF NOT EXISTS idx_requests_category ON requests(category_id);
CREATE INDEX IF NOT EXISTS idx_requests_created_at ON requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_request_history_request ON request_history(request_id, created_at);

COMMENT ON TABLE auth.users IS 'Пользователи приложения: app_user и app_admin';
COMMENT ON TABLE request_categories IS 'Справочник категорий производственных заявок';
COMMENT ON TABLE request_statuses IS 'Справочник статусов обработки заявок';
COMMENT ON TABLE requests IS 'Основная таблица производственных заявок';
COMMENT ON CONSTRAINT requests_request_number_key ON requests IS 'Уникальный номер заявки';
COMMENT ON CONSTRAINT requests_priority_check ON requests IS 'Допустимые значения приоритета';
