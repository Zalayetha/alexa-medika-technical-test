-- Alexa Medika Dashboard - Standalone PostgreSQL Schema, RLS & Seed Dump
-- Generated from Drizzle migrations + packages/db/src/seed.ts
--
-- Usage:
--   createdb alexa_medika
--   psql -d alexa_medika -v ON_ERROR_STOP=1 -f database/alexa_medika.sql
--
-- Default test accounts (password for all 4: Password123!):
--   superadmin@alexamedika.com (Charts, Table, Component Library, User Management | Jakarta + Surabaya)
--   user2@alexamedika.com      (Charts only | Jakarta)
--   user3@alexamedika.com      (Table only | Surabaya)
--   user4@alexamedika.com      (Charts, Table, Component Library | Jakarta + Surabaya)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'alexa_app') THEN
    CREATE ROLE "alexa_app" LOGIN PASSWORD 'alexa_app_password'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  ELSE
    ALTER ROLE "alexa_app" LOGIN PASSWORD 'alexa_app_password'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;

--
-- PostgreSQL database dump
--



-- Dumped from database version 18.7
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: offices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.offices (
    id uuid DEFAULT uuidv7() NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: sales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sales (
    id uuid DEFAULT uuidv7() NOT NULL,
    office_id uuid NOT NULL,
    product_name text NOT NULL,
    category text NOT NULL,
    quantity integer NOT NULL,
    unit_price integer NOT NULL,
    discount integer DEFAULT 0 NOT NULL,
    total integer GENERATED ALWAYS AS (((quantity * unit_price) - discount)) STORED NOT NULL,
    sold_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sales_discount_non_negative CHECK ((discount >= 0)),
    CONSTRAINT sales_quantity_positive CHECK ((quantity > 0)),
    CONSTRAINT sales_total_non_negative CHECK ((((quantity * unit_price) - discount) >= 0)),
    CONSTRAINT sales_unit_price_non_negative CHECK ((unit_price >= 0))
);

ALTER TABLE ONLY public.sales FORCE ROW LEVEL SECURITY;


--
-- Name: user_offices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_offices (
    user_id uuid NOT NULL,
    office_id uuid NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT uuidv7() NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    allow_dashboard_chart boolean DEFAULT false NOT NULL,
    allow_dashboard_table boolean DEFAULT false NOT NULL,
    allow_component_library boolean DEFAULT false NOT NULL,
    allow_user_management boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Data for Name: offices; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.offices VALUES ('01940000-0000-7000-8000-000000000001', 'jakarta', 'Jakarta', '2026-12-16 00:42:20.6082+00');
INSERT INTO public.offices VALUES ('01940000-0000-7000-8000-000000000002', 'surabaya', 'Surabaya', '2026-12-16 00:42:20.6082+00');


--
-- Data for Name: sales; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000001', '01940000-0000-7000-8000-000000000001', 'Paracetamol 500mg Box', 'Pharmaceuticals', 120, 25000, 100000, DEFAULT, '2026-07-08 03:00:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000002', '01940000-0000-7000-8000-000000000001', 'Digital Blood Pressure Monitor', 'Diagnostics', 15, 450000, 250000, DEFAULT, '2026-07-21 06:30:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000003', '01940000-0000-7000-8000-000000000001', 'Nitrile Examination Gloves (100pcs)', 'Consumables', 80, 85000, 200000, DEFAULT, '2026-08-05 04:15:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000004', '01940000-0000-7000-8000-000000000001', 'Amoxicillin 500mg Strip Pack', 'Pharmaceuticals', 95, 42000, 90000, DEFAULT, '2026-08-19 08:00:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000005', '01940000-0000-7000-8000-000000000001', 'Portable Pulse Oximeter', 'Diagnostics', 30, 185000, 150000, DEFAULT, '2026-09-07 02:45:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000006', '01940000-0000-7000-8000-000000000001', 'Nebulizer Compressor Unit', 'Equipment', 12, 680000, 360000, DEFAULT, '2026-09-24 07:10:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000007', '01940000-0000-7000-8000-000000000001', 'Surgical Face Mask 3-Ply (50pcs)', 'Consumables', 200, 32000, 300000, DEFAULT, '2026-10-06 05:00:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000008', '01940000-0000-7000-8000-000000000001', 'Infrared Forehead Thermometer', 'Diagnostics', 24, 275000, 200000, DEFAULT, '2026-10-22 09:20:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000009', '01940000-0000-7000-8000-000000000001', 'Vitamin D3 1000 IU Bottle', 'Pharmaceuticals', 70, 95000, 150000, DEFAULT, '2026-11-09 03:30:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000010', '01940000-0000-7000-8000-000000000001', 'Patient Monitor 5-Parameter', 'Equipment', 2, 4850000, 500000, DEFAULT, '2026-11-23 06:45:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000011', '01940000-0000-7000-8000-000000000001', 'Sterile IV Catheter Set', 'Consumables', 140, 38000, 120000, DEFAULT, '2026-12-04 04:00:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000012', '01940000-0000-7000-8000-000000000001', 'Blood Glucose Test Strips (50pcs)', 'Diagnostics', 55, 145000, 175000, DEFAULT, '2026-12-14 08:15:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000013', '01940000-0000-7000-8000-000000000002', 'Paracetamol 500mg Box', 'Pharmaceuticals', 90, 25000, 50000, DEFAULT, '2026-07-11 03:30:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000014', '01940000-0000-7000-8000-000000000002', 'Sterile Gauze Pads (100pcs)', 'Consumables', 110, 48000, 180000, DEFAULT, '2026-07-26 05:15:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000015', '01940000-0000-7000-8000-000000000002', 'Digital Blood Pressure Monitor', 'Diagnostics', 10, 450000, 150000, DEFAULT, '2026-08-08 04:00:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000016', '01940000-0000-7000-8000-000000000002', 'Wheelchair Foldable Standard', 'Equipment', 6, 1350000, 300000, DEFAULT, '2026-08-22 07:45:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000017', '01940000-0000-7000-8000-000000000002', 'Omeprazole 20mg Capsule Box', 'Pharmaceuticals', 85, 54000, 90000, DEFAULT, '2026-09-10 02:30:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000018', '01940000-0000-7000-8000-000000000002', 'Nitrile Examination Gloves (100pcs)', 'Consumables', 65, 85000, 125000, DEFAULT, '2026-09-25 06:00:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000019', '01940000-0000-7000-8000-000000000002', 'Portable Pulse Oximeter', 'Diagnostics', 22, 185000, 70000, DEFAULT, '2026-10-12 04:40:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000020', '01940000-0000-7000-8000-000000000002', 'Nebulizer Compressor Unit', 'Equipment', 8, 680000, 240000, DEFAULT, '2026-10-27 08:10:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000021', '01940000-0000-7000-8000-000000000002', 'Vitamin C 1000mg Effervescent', 'Pharmaceuticals', 100, 62000, 200000, DEFAULT, '2026-11-11 03:15:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000022', '01940000-0000-7000-8000-000000000002', 'Surgical Face Mask 3-Ply (50pcs)', 'Consumables', 150, 32000, 150000, DEFAULT, '2026-11-26 05:50:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000023', '01940000-0000-7000-8000-000000000002', 'Stethoscope Dual-Head Classic', 'Equipment', 14, 520000, 180000, DEFAULT, '2026-12-06 07:00:00+00', '2026-12-16 00:42:20.791841+00');
INSERT INTO public.sales VALUES ('01940000-0000-7000-8002-000000000024', '01940000-0000-7000-8000-000000000002', 'Blood Glucose Test Strips (50pcs)', 'Diagnostics', 40, 145000, 100000, DEFAULT, '2026-12-15 06:25:00+00', '2026-12-16 00:42:20.791841+00');


--
-- Data for Name: user_offices; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.user_offices VALUES ('01940000-0000-7000-8001-000000000001', '01940000-0000-7000-8000-000000000001');
INSERT INTO public.user_offices VALUES ('01940000-0000-7000-8001-000000000001', '01940000-0000-7000-8000-000000000002');
INSERT INTO public.user_offices VALUES ('01940000-0000-7000-8001-000000000002', '01940000-0000-7000-8000-000000000001');
INSERT INTO public.user_offices VALUES ('01940000-0000-7000-8001-000000000003', '01940000-0000-7000-8000-000000000002');
INSERT INTO public.user_offices VALUES ('01940000-0000-7000-8001-000000000004', '01940000-0000-7000-8000-000000000001');
INSERT INTO public.user_offices VALUES ('01940000-0000-7000-8001-000000000004', '01940000-0000-7000-8000-000000000002');


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.users VALUES ('01940000-0000-7000-8001-000000000001', 'superadmin@alexamedika.com', '$argon2id$v=19$m=65536,t=3,p=4$4AwptYQ2S05PliTeF3BBcA$Qm6bApZRAvg4wUW8QqigrwisX5Cr5lv7XJQeITn/aVg', true, true, true, true, '2026-12-16 00:42:20.661029+00', '2026-12-16 00:42:20.661029+00');
INSERT INTO public.users VALUES ('01940000-0000-7000-8001-000000000002', 'user2@alexamedika.com', '$argon2id$v=19$m=65536,t=3,p=4$oXl+JhLRlw0W2Tt0opZtPg$HnDnD20co6iVFs7cTYFOyIDbgTJoxzBfOoglyAmbmZ4', true, false, false, false, '2026-12-16 00:42:20.704381+00', '2026-12-16 00:42:20.704381+00');
INSERT INTO public.users VALUES ('01940000-0000-7000-8001-000000000003', 'user3@alexamedika.com', '$argon2id$v=19$m=65536,t=3,p=4$bEm5n9E/q86vkDqvoDw93Q$S6x4z0B0bmxomHIxPM1aiAM8FfwKwyz7gZtJH+rvI4s', false, true, false, false, '2026-12-16 00:42:20.741689+00', '2026-12-16 00:42:20.741689+00');
INSERT INTO public.users VALUES ('01940000-0000-7000-8001-000000000004', 'user4@alexamedika.com', '$argon2id$v=19$m=65536,t=3,p=4$kpyscA2fmw+DAvns804OFA$2IJ7jx5BGJNsZVReXLBXWAhMY2Y+pinOZcaDxlpxWPs', true, true, true, false, '2026-12-16 00:42:20.778931+00', '2026-12-16 00:42:20.778931+00');


--
-- Name: offices offices_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offices
    ADD CONSTRAINT offices_code_unique UNIQUE (code);


--
-- Name: offices offices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offices
    ADD CONSTRAINT offices_pkey PRIMARY KEY (id);


--
-- Name: sales sales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales
    ADD CONSTRAINT sales_pkey PRIMARY KEY (id);


--
-- Name: user_offices user_offices_user_id_office_id_pk; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_offices
    ADD CONSTRAINT user_offices_user_id_office_id_pk PRIMARY KEY (user_id, office_id);


--
-- Name: users users_email_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: sales_office_sold_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sales_office_sold_at_idx ON public.sales USING btree (office_id, sold_at);


--
-- Name: user_offices_office_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_offices_office_id_idx ON public.user_offices USING btree (office_id);


--
-- Name: sales sales_office_id_offices_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales
    ADD CONSTRAINT sales_office_id_offices_id_fk FOREIGN KEY (office_id) REFERENCES public.offices(id) ON DELETE RESTRICT;


--
-- Name: user_offices user_offices_office_id_offices_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_offices
    ADD CONSTRAINT user_offices_office_id_offices_id_fk FOREIGN KEY (office_id) REFERENCES public.offices(id) ON DELETE CASCADE;


--
-- Name: user_offices user_offices_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_offices
    ADD CONSTRAINT user_offices_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: sales; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

--
-- Name: sales sales_office_isolation_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY sales_office_isolation_select ON public.sales FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.user_offices uo
  WHERE ((uo.user_id = (NULLIF(current_setting('app.user_id'::text, true), ''::text))::uuid) AND (uo.office_id = sales.office_id)))));


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO alexa_app;


--
-- Name: TABLE offices; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.offices TO alexa_app;


--
-- Name: TABLE sales; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.sales TO alexa_app;


--
-- Name: TABLE user_offices; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.user_offices TO alexa_app;


--
-- Name: TABLE users; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.users TO alexa_app;


--
-- PostgreSQL database dump complete
--
